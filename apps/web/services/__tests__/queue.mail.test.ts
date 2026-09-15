export {};
const mockSend = jest.fn();
const mockSmtp = jest.fn();
const mockInfo = jest.fn();
const mockError = jest.fn();
jest.mock("resend", () => ({
    Resend: jest.fn(() => ({ emails: { send: mockSend } })),
}));
jest.mock("nodemailer", () => ({
    createTransport: jest.fn(() => ({ sendMail: mockSmtp })),
}));
jest.mock("../logger", () => ({ info: mockInfo, error: mockError }));
jest.mock("@courselit/utils", () => ({
    jwtUtils: { generateToken: () => "synthetic-token" },
}));
jest.mock("@models/Notification", () => ({ __esModule: true, default: {} }));
jest.mock("mongodb", () => ({ ObjectId: jest.fn() }));
const originalEnv = { ...process.env };
const originalFetch = global.fetch;
const payload = {
    from: "sender@example.invalid",
    to: ["recipient@example.invalid"],
    subject: "Test",
    body: "private synthetic OTP",
};
beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    process.env.RESEND_API_KEY = "test-only";
    process.env.COURSELIT_JWT_SECRET = "test-only";
    delete process.env.EMAIL_HOST;
    delete process.env.EMAIL_USER;
    delete process.env.EMAIL_PASS;
    mockSend
        .mockReset()
        .mockResolvedValue({ data: { id: "accepted-id" }, error: null });
    mockSmtp.mockReset().mockResolvedValue({ messageId: "smtp-id" });
    global.fetch = jest.fn().mockRejectedValue(new Error("queue offline"));
});
afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
});
const deliver = async () => (await import("../queue")).addMailJob(payload);
it("queues successfully without sending locally", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
        status: 200,
        json: async () => ({ success: true }),
    });
    await expect(deliver()).resolves.toBeUndefined();
    expect(mockSend).not.toHaveBeenCalled();
    expect(mockSmtp).not.toHaveBeenCalled();
});
it("accepts direct Resend only with message ID", async () => {
    await expect(deliver()).resolves.toBeUndefined();
    expect(mockInfo).toHaveBeenLastCalledWith("Mail accepted by Resend", {
        messageId: "accepted-id",
    });
    expect(mockSmtp).not.toHaveBeenCalled();
});
it.each(["validation_error", "rate_limit_exceeded", "application_error"])(
    "fails honestly on returned %s",
    async (name) => {
        mockSend.mockResolvedValue({
            data: null,
            error: { name, message: "private provider detail" },
        });
        await expect(deliver()).rejects.toThrow();
        expect(mockSmtp).not.toHaveBeenCalled();
        expect(mockInfo).not.toHaveBeenCalled();
        expect(JSON.stringify(mockError.mock.calls)).not.toContain(
            payload.body,
        );
        expect(JSON.stringify(mockError.mock.calls)).not.toContain(
            "private provider detail",
        );
    },
);
it.each([null, {}, { id: "" }])(
    "rejects malformed response: %j",
    async (data) => {
        mockSend.mockResolvedValue({ data, error: null });
        await expect(deliver()).rejects.toThrow();
        expect(mockInfo).not.toHaveBeenCalled();
    },
);
it("does not fall back to configured SMTP after an ambiguous Resend failure", async () => {
    process.env.EMAIL_HOST = "smtp.example.invalid";
    process.env.EMAIL_USER = "synthetic";
    process.env.EMAIL_PASS = "synthetic";
    mockSend.mockRejectedValue(new Error("timeout"));
    await expect(deliver()).rejects.toThrow();
    expect(mockSmtp).not.toHaveBeenCalled();
});
it("rejects when no provider is configured", async () => {
    delete process.env.RESEND_API_KEY;
    await expect(deliver()).rejects.toThrow();
    expect(mockInfo).not.toHaveBeenCalled();
});
it("preserves SMTP-only delivery", async () => {
    delete process.env.RESEND_API_KEY;
    process.env.EMAIL_HOST = "smtp.example.invalid";
    process.env.EMAIL_USER = "synthetic";
    process.env.EMAIL_PASS = "synthetic";
    await expect(deliver()).resolves.toBeUndefined();
    expect(mockSmtp).toHaveBeenCalledTimes(1);
    expect(mockSend).not.toHaveBeenCalled();
});
