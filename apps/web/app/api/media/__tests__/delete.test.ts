import { DELETE } from "../[mediaId]/[type]/route";
import { auth } from "@/auth";
import Domain from "@models/Domain";
import User from "@models/User";
import Lesson from "@models/Lesson";
import { deleteStoredMedia } from "@/services/media-storage";
import type { NextRequest } from "next/server";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/services/media-storage", () => ({ deleteStoredMedia: jest.fn() }));
jest.mock("@courselit/utils", () => ({
    checkPermission: jest.requireActual(
        "../../../../../../packages/utils/src/check-permissions",
    ).default,
}));
jest.mock("@models/Domain", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("@models/User", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("@models/Lesson", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("@models/Course", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("@models/Page", () => ({
    __esModule: true,
    default: { find: jest.fn() },
}));
jest.mock("@models/CertificateTemplate", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("@models/CommunityPost", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("@models/CommunityComment", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
const media = {
    mediaId: "01234567-89ab-4cde-8fab-0123456789ab",
    originalFileName: "a.pdf",
    file: "https://s3.invalid/bucket/uploads/academy/a.pdf",
};
const req = { headers: new Headers({ domain: "academy" }) } as NextRequest;
const params = {
    params: Promise.resolve({ mediaId: media.mediaId, type: "lesson" }),
};
beforeEach(() => {
    jest.resetAllMocks();
    (Domain.findOne as jest.Mock).mockResolvedValue({
        _id: "domain-1",
        name: "academy",
    });
    (auth as jest.Mock).mockResolvedValue({
        user: { email: "lab@example.invalid" },
    });
    (User.findOne as jest.Mock).mockResolvedValue({
        _id: "user-1",
        userId: "user-1",
        permissions: ["media:manage", "course:manage_any"],
    });
    (Lesson.findOne as jest.Mock).mockResolvedValue({
        creatorId: "user-1",
        media,
    });
});
it("loads attached media in the authenticated domain, then deletes it", async () => {
    expect((await DELETE(req, params)).status).toBe(200);
    expect(Lesson.findOne).toHaveBeenCalledWith({
        domain: "domain-1",
        "media.mediaId": media.mediaId,
    });
    expect(deleteStoredMedia).toHaveBeenCalledWith(media, "academy");
});
it("rejects unauthenticated requests", async () => {
    (auth as jest.Mock).mockResolvedValue(null);
    expect((await DELETE(req, params)).status).toBe(401);
    expect(deleteStoredMedia).not.toHaveBeenCalled();
});
it("rejects missing media permission", async () => {
    (User.findOne as jest.Mock).mockResolvedValue({
        permissions: ["course:manage_any"],
    });
    expect((await DELETE(req, params)).status).toBe(403);
    expect(deleteStoredMedia).not.toHaveBeenCalled();
});
it("rejects media absent from this domain", async () => {
    (Lesson.findOne as jest.Mock).mockResolvedValue(null);
    expect((await DELETE(req, params)).status).toBe(403);
    expect(deleteStoredMedia).not.toHaveBeenCalled();
});
it("rejects another authors lesson without manage-any permission", async () => {
    (User.findOne as jest.Mock).mockResolvedValue({
        _id: "other",
        permissions: ["media:manage", "course:manage"],
    });
    expect((await DELETE(req, params)).status).toBe(403);
    expect(deleteStoredMedia).not.toHaveBeenCalled();
});
it("does not report success on storage failure", async () => {
    (deleteStoredMedia as jest.Mock).mockRejectedValue(new Error("S3 denied"));
    expect((await DELETE(req, params)).status).toBe(500);
});
it("rejects records removed between authorization and retrieval", async () => {
    (Lesson.findOne as jest.Mock)
        .mockResolvedValueOnce({ creatorId: "user-1", media })
        .mockResolvedValueOnce(null);
    expect((await DELETE(req, params)).status).toBe(403);
    expect(deleteStoredMedia).not.toHaveBeenCalled();
});
