/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { renderMediaPreview } from "../media-renderer";

describe("community media renderer", () => {
    it.each([undefined, ""])(
        "does not render a YouTube attachment without a URL (%s)",
        (url) => {
            const media = { type: "youtube" as const, title: "Lesson", url };
            expect(renderMediaPreview(media)).toBeNull();
            expect(
                renderMediaPreview(media, { renderActualFile: true }),
            ).toBeNull();
        },
    );

    it("renders the thumbnail and player for a valid YouTube attachment", () => {
        const media = {
            type: "youtube" as const,
            title: "Lesson",
            url: "https://www.youtube.com/embed/video-123",
        };
        const preview = render(renderMediaPreview(media));
        expect(
            screen.getByAltText("YouTube thumbnail").getAttribute("src"),
        ).toBe("https://img.youtube.com/vi/video-123/hqdefault.jpg");
        preview.rerender(renderMediaPreview(media, { renderActualFile: true }));
        expect(
            screen.getByTitle("YouTube video player").getAttribute("src"),
        ).toBe(media.url);
    });
});
