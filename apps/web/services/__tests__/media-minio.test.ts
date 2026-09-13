import { deleteFile } from "../minio";
import {
    S3Client,
    DeleteObjectCommand,
    HeadObjectCommand,
} from "@aws-sdk/client-s3";
jest.mock("@aws-sdk/client-s3", () => ({
    S3Client: jest.fn(),
    DeleteObjectCommand: jest.fn(),
    HeadObjectCommand: jest.fn(),
    PutObjectCommand: jest.fn(),
}));
const send = jest.fn();
beforeEach(() => {
    jest.clearAllMocks();
    send.mockReset();
    (S3Client as jest.Mock).mockImplementation(() => ({ send }));
    process.env.MINIO_ENDPOINT = "http://127.0.0.1:9000";
    process.env.MINIO_BUCKET = "lab";
});
it("verifies absence of the same key after delete", async () => {
    send.mockResolvedValueOnce({}).mockRejectedValueOnce({
        $metadata: { httpStatusCode: 404 },
    });
    await deleteFile("uploads/domain/file.pdf");
    expect(DeleteObjectCommand).toHaveBeenCalledWith({
        Bucket: "lab",
        Key: "uploads/domain/file.pdf",
    });
    expect(HeadObjectCommand).toHaveBeenCalledWith({
        Bucket: "lab",
        Key: "uploads/domain/file.pdf",
    });
});
it("rejects acknowledged deletion when the object remains", async () => {
    send.mockResolvedValue({});
    await expect(deleteFile("file")).rejects.toThrow("Object still exists");
});
it.each([403, 500])(
    "propagates HEAD %s instead of declaring deletion",
    async (status) => {
        const error = { $metadata: { httpStatusCode: status } };
        send.mockResolvedValueOnce({}).mockRejectedValueOnce(error);
        await expect(deleteFile("file")).rejects.toBe(error);
    },
);
it("propagates a delete failure", async () => {
    send.mockRejectedValue(new Error("offline"));
    await expect(deleteFile("file")).rejects.toThrow("offline");
    expect(send).toHaveBeenCalledTimes(1);
});
