jest.mock("@courselit/utils", () => ({
    checkPermission: jest.fn(),
    FetchBuilder: jest.fn(),
    getPlanPrice: jest.fn(),
}));
import {
    formattedLocaleDate,
    sortCourseGroups,
    constructThumbnailUrlFromFileUrl,
} from "../utils";

describe("public content helpers", () => {
    it("handles a product projection with no groups", () => {
        expect(sortCourseGroups({})).toEqual([]);
    });

    it("sorts available groups by rank", () => {
        const groups = [
            { id: "late", rank: 2 },
            { id: "first", rank: 0 },
        ];
        expect(sortCourseGroups({ groups }).map((group) => group.id)).toEqual([
            "first",
            "late",
        ]);
    });

    it("formats GraphQL timestamp strings like Date and number values", () => {
        const timestamp = Date.UTC(2026, 8, 17, 15);
        expect(formattedLocaleDate(String(timestamp))).toBe(
            formattedLocaleDate(timestamp),
        );
        expect(formattedLocaleDate(new Date(timestamp))).toBe(
            formattedLocaleDate(timestamp),
        );
    });

    it("keeps thumbnail directory and the empty URL behavior", () => {
        expect(
            constructThumbnailUrlFromFileUrl(
                "https://media.example/course/video.mp4",
            ),
        ).toBe("https://media.example/course/thumb.webp");
        expect(constructThumbnailUrlFromFileUrl("")).toBeNull();
    });
});
