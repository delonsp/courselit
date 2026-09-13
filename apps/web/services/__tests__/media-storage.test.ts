import { directUploadKey, deleteStoredMedia } from "../media-storage";
import { deleteMedia } from "../medialit";
import { deleteFile } from "../minio";
import type { Media } from "@courselit/common-models";
jest.mock("../medialit", () => ({ deleteMedia: jest.fn() }));
jest.mock("../minio", () => ({ deleteFile: jest.fn() }));
const id = "01234567-89ab-4cde-8fab-0123456789ab";
const media = {
    mediaId: id,
    file: `https://s3.example.invalid/bucket/uploads/academy/${id}.pdf`,
} as Media;
beforeEach(() => {
    jest.clearAllMocks();
    process.env.MINIO_CDN_ENDPOINT = "https://s3.example.invalid/bucket";
    process.env.MINIO_PREFIX = "uploads";
});
it("deletes the exact direct-upload object without calling MediaLit", async () => {
    await deleteStoredMedia(media, "academy");
    expect(deleteFile).toHaveBeenCalledWith(`uploads/academy/${id}.pdf`);
    expect(deleteMedia).not.toHaveBeenCalled();
});
it("keeps MediaLit media on its original path", async () => {
    await deleteStoredMedia(
        { ...media, mediaId: "medialit-generated-id" },
        "academy",
    );
    expect(deleteMedia).toHaveBeenCalledWith("medialit-generated-id");
    expect(deleteFile).not.toHaveBeenCalled();
});
it.each([
    ["other origin", `https://other.invalid/bucket/uploads/academy/${id}.pdf`],
    [
        "other bucket",
        `https://s3.example.invalid/other/uploads/academy/${id}.pdf`,
    ],
    [
        "other domain",
        `https://s3.example.invalid/bucket/uploads/other/${id}.pdf`,
    ],
    [
        "other identifier",
        `https://s3.example.invalid/bucket/uploads/academy/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf`,
    ],
    [
        "extra path",
        `https://s3.example.invalid/bucket/uploads/academy/${id}/another.pdf`,
    ],
    [
        "encoded separator",
        `https://s3.example.invalid/bucket/uploads/academy/${id}.pdf%2fanother`,
    ],
    [
        "credentials",
        `https://user:pass@s3.example.invalid/bucket/uploads/academy/${id}.pdf`,
    ],
    [
        "query",
        `https://s3.example.invalid/bucket/uploads/academy/${id}.pdf?key=other`,
    ],
    ["missing URL", undefined],
])("rejects %s without deleting anything", async (_, file) => {
    await expect(
        deleteStoredMedia({ ...media, file }, "academy"),
    ).rejects.toThrow();
    expect(deleteFile).not.toHaveBeenCalled();
    expect(deleteMedia).not.toHaveBeenCalled();
});
it("propagates storage failure without falling back to MediaLit", async () => {
    (deleteFile as jest.Mock).mockRejectedValueOnce(
        new Error("S3 unavailable"),
    );
    await expect(deleteStoredMedia(media, "academy")).rejects.toThrow(
        "S3 unavailable",
    );
    expect(deleteMedia).not.toHaveBeenCalled();
});
it("supports extensionless uploads", () => {
    expect(
        directUploadKey(
            { ...media, file: media.file!.replace(".pdf", "") },
            "academy",
        ),
    ).toBe(`uploads/academy/${id}`);
});
