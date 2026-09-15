export {};
const mockSend = jest.fn();
const mockSmtp = jest.fn();
const mockInfo = jest.fn();
const mockError = jest.fn();
let mockProcessor: (job: {
    id: string;
    data: Record<string, unknown>;
}) => Promise<void>;
jest.mock("resend", () => ({
    Resend: jest.fn(() => ({ emails: { send: mockSend } })),
}));
jest.mock("nodemailer", () => ({
    createTransport: jest.fn(() => ({ sendMail: mockSmtp })),
}));
jest.mock("bullmq", () => ({
    Worker: jest.fn().mockImplementation((_name, processor) => {
        mockProcessor = processor;
    }),
}));
jest.mock("../../src/redis", () => ({ __esModule: true, default: {} }));
jest.mock("../../src/logger", () => ({
    logger: { info: mockInfo, error: mockError },
}));
const originalEnv = { ...process.env };
const payload = {
    from: "sender@example.invalid",
    to: "recipient@example.invalid",
    subject: "Test",
    html: "synthetic body",
};
beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    process.env.RESEND_API_KEY = "test-only";
    process.env.NODE_ENV = "production";
    mockSend
        .mockReset()
        .mockResolvedValue({ data: { id: "accepted-id" }, error: null });
    mockSmtp.mockReset().mockResolvedValue({ messageId: "smtp-id" });
});
afterEach(() => {
    process.env = { ...originalEnv };
});
for (const path of ["worker", "automation"]) {
    const deliver = async () => {
        if (path === "worker") {
            await import("../../src/domain/worker");
            return mockProcessor({
                id: "job-id",
                data: { ...payload, body: payload.html },
            });
        }
        return (await import("../../src/mail")).sendMail(payload);
    };
    describe(path, () => {
        it("accepts a provider message ID", async () => {
            await expect(deliver()).resolves.toBeUndefined();
            expect(mockSend).toHaveBeenCalledTimes(1);
            expect(mockSmtp).not.toHaveBeenCalled();
            if (path === "worker")
                expect(mockInfo).toHaveBeenLastCalledWith(
                    { jobId: "job-id", messageId: "accepted-id" },
                    "queue: mail accepted by Resend",
                );
        });
        it.each([
            "validation_error",
            "rate_limit_exceeded",
            "application_error",
        ])(
            "rejects returned %s without success or SMTP fallback",
            async (name) => {
                mockSend.mockResolvedValue({
                    data: null,
                    error: { name, message: "private provider detail" },
                });
                await expect(deliver()).rejects.toThrow(
                    `Resend rejected mail: ${name}`,
                );
                expect(mockSmtp).not.toHaveBeenCalled();
                expect(JSON.stringify(mockInfo.mock.calls)).not.toContain(
                    "accepted by Resend",
                );
                expect(JSON.stringify(mockError.mock.calls)).not.toContain(
                    "private provider detail",
                );
            },
        );
        it.each([null, {}, { id: "" }])(
            "rejects missing message ID: %j",
            async (data) => {
                mockSend.mockResolvedValue({ data, error: null });
                await expect(deliver()).rejects.toThrow(
                    "Resend returned no message ID",
                );
                expect(mockSmtp).not.toHaveBeenCalled();
            },
        );
        it("propagates transport exceptions without duplicate SMTP send", async () => {
            mockSend.mockRejectedValue(new Error("network timeout"));
            await expect(deliver()).rejects.toThrow("network timeout");
            expect(mockSmtp).not.toHaveBeenCalled();
        });
        it("uses SMTP when Resend is not selected", async () => {
            delete process.env.RESEND_API_KEY;
            await expect(deliver()).resolves.toBeUndefined();
            expect(mockSend).not.toHaveBeenCalled();
            expect(mockSmtp).toHaveBeenCalledTimes(1);
        });
        it("propagates SMTP rejection", async () => {
            delete process.env.RESEND_API_KEY;
            mockSmtp.mockRejectedValue(new Error("smtp unavailable"));
            await expect(deliver()).rejects.toThrow("smtp unavailable");
        });
    });
}
