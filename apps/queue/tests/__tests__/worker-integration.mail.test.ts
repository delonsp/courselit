export {};
const mockSend = jest.fn();
jest.mock("resend", () => ({
    Resend: jest.fn(() => ({ emails: { send: mockSend } })),
}));
jest.mock("nodemailer", () => ({
    createTransport: () => ({
        sendMail: () => {
            throw new Error("Unexpected SMTP call");
        },
    }),
}));
jest.mock("../../src/logger", () => ({
    logger: { info: jest.fn(), error: jest.fn() },
}));
jest.mock("../../src/redis", () => ({
    __esModule: true,
    default: {
        path: process.env.MAIL_TEST_REDIS_SOCKET,
        maxRetriesPerRequest: null,
    },
}));
const describeIsolated = process.env.MAIL_TEST_REDIS_SOCKET
    ? describe
    : describe.skip;
describeIsolated(
    "real BullMQ on an explicitly supplied isolated Redis socket",
    () => {
        let worker: import("bullmq").Worker;
        let queue: import("bullmq").Queue;
        const originalKey = process.env.RESEND_API_KEY;
        beforeAll(async () => {
            process.env.RESEND_API_KEY = "test-only";
            const { Queue } = await import("bullmq");
            queue = new Queue("mail", {
                connection: { path: process.env.MAIL_TEST_REDIS_SOCKET },
            });
            worker = (await import("../../src/domain/worker")).default;
            await worker.waitUntilReady();
        });
        afterAll(async () => {
            await worker?.close();
            await queue?.obliterate({ force: true });
            await queue?.close();
            if (originalKey === undefined) delete process.env.RESEND_API_KEY;
            else process.env.RESEND_API_KEY = originalKey;
        });
        it.each([
            [
                "rejected",
                {
                    data: null,
                    error: { name: "validation_error", message: "synthetic" },
                },
                "failed",
            ],
            ["malformed", { data: null, error: null }, "failed"],
            [
                "accepted",
                { data: { id: "synthetic-id" }, error: null },
                "completed",
            ],
        ])(
            "marks %s response as %s",
            async (_name, response, expectedState) => {
                mockSend.mockReset().mockResolvedValue(response);
                const job = await queue.add("mail", {
                    from: "sender@example.invalid",
                    to: "recipient@example.invalid",
                    subject: "Synthetic",
                    body: "Synthetic",
                });
                let state = await job.getState();
                for (
                    let i = 0;
                    i < 100 && !["failed", "completed"].includes(state);
                    i++
                ) {
                    await new Promise((resolve) => setTimeout(resolve, 20));
                    state = await job.getState();
                }
                expect(state).toBe(expectedState);
                expect(mockSend).toHaveBeenCalledTimes(1);
                if (!job.id) throw new Error("Expected a persisted job ID");
                const persisted = await queue.getJob(job.id);
                if (expectedState === "failed")
                    expect(persisted?.failedReason).toContain("Resend");
                expect(persisted?.opts.attempts || 1).toBe(1);
            },
        );
    },
);
