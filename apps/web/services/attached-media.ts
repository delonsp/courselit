import type { Media } from "@courselit/common-models";
import type { Domain } from "@models/Domain";
import DomainModel from "@models/Domain";
import CourseModel from "@models/Course";
import LessonModel from "@models/Lesson";
import PageModel from "@models/Page";
import UserModel from "@models/User";
import CommunityPostModel from "@models/CommunityPost";
import CommunityCommentModel from "@models/CommunityComment";
import CertificateTemplateModel from "@models/CertificateTemplate";

/** Search structured media values, never substrings in editor/user text. */
function find(value: any, mediaId: string): Media | undefined {
    if (!value || typeof value !== "object") return;
    if (typeof value.toObject === "function") value = value.toObject();
    if (value.mediaId === mediaId && typeof value.originalFileName === "string")
        return value;
    for (const child of Object.values(value)) {
        const result = find(child, mediaId);
        if (result) return result;
    }
}

/** Caller must first check the operation's permission for this entity type. */
export async function findAttachedMedia(
    type: string,
    mediaId: string,
    domain: Domain,
): Promise<Media | undefined> {
    const scope = { domain: domain._id };
    switch (type) {
        case "course": {
            const row = await CourseModel.findOne({
                ...scope,
                "featuredImage.mediaId": mediaId,
            });
            return row?.featuredImage;
        }
        case "lesson": {
            const row = await LessonModel.findOne({
                ...scope,
                "media.mediaId": mediaId,
            });
            return row?.media;
        }
        case "user": {
            const row = await UserModel.findOne({
                ...scope,
                "avatar.mediaId": mediaId,
            });
            return row?.avatar;
        }
        case "page": {
            const pages = await PageModel.find(scope);
            for (const row of pages) {
                const media = find(
                    [
                        row.layout,
                        row.draftLayout,
                        row.socialImage,
                        row.draftSocialImage,
                    ],
                    mediaId,
                );
                if (media) return media;
            }
            return;
        }
        case "domain":
            return find(
                await DomainModel.findOne({ _id: domain._id }),
                mediaId,
            );
        case "community": {
            const post = await CommunityPostModel.findOne({
                ...scope,
                "media.media.mediaId": mediaId,
            });
            const media = find(post?.media, mediaId);
            if (media) return media;
            const comment = await CommunityCommentModel.findOne({
                ...scope,
                $or: [
                    { "media.media.mediaId": mediaId },
                    { "replies.media.media.mediaId": mediaId },
                ],
            });
            return find([comment?.media, comment?.replies], mediaId);
        }
        case "certificate": {
            const row = await CertificateTemplateModel.findOne({
                ...scope,
                $or: [
                    { "signatureImage.mediaId": mediaId },
                    { "logo.mediaId": mediaId },
                ],
            });
            return find([row?.signatureImage, row?.logo], mediaId);
        }
    }
}
