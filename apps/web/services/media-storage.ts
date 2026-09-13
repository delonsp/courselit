import type { Media } from "@courselit/common-models";
import { deleteMedia as deleteMediaLitMedia } from "./medialit";
import { deleteFile } from "./minio";

const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Use only metadata loaded from an authorized, domain-scoped database record. */
export function directUploadKey(
    media: Media,
    group: string,
): string | undefined {
    // uploadFile assigns UUIDs; MediaLit assigns its own non-UUID identifiers.
    if (!uuid.test(media.mediaId)) return undefined;
    const endpoint =
        process.env.MINIO_CDN_ENDPOINT ||
        `${process.env.MINIO_ENDPOINT}/${process.env.MINIO_BUCKET}`;
    if (!media.file || !group || /[\\/]/.test(group)) {
        throw new Error("Invalid stored media location");
    }
    const base = new URL(endpoint.replace(/\/$/, "") + "/");
    const file = new URL(media.file);
    if (
        file.origin !== base.origin ||
        file.username ||
        file.password ||
        file.search ||
        file.hash ||
        !file.pathname.startsWith(base.pathname)
    ) {
        throw new Error("Media is outside the configured storage");
    }
    const key = decodeURIComponent(file.pathname.slice(base.pathname.length));
    const prefix = `${process.env.MINIO_PREFIX || "uploads"}/${group}/`;
    if (!key.startsWith(prefix))
        throw new Error("Media belongs to another domain");
    const filename = key.slice(prefix.length);
    const suffix = filename.slice(media.mediaId.length);
    if (
        !filename.startsWith(media.mediaId) ||
        (suffix !== "" && !/^\.[a-zA-Z0-9_-]+$/.test(suffix))
    ) {
        throw new Error("Media identifier does not match the stored object");
    }
    return key;
}

export async function deleteStoredMedia(
    media: Media,
    group: string,
): Promise<void> {
    const key = directUploadKey(media, group);
    if (key !== undefined) {
        await deleteFile(key);
    } else {
        await deleteMediaLitMedia(media.mediaId);
    }
}
