import {
    normalizeBunnyEmbedUrl,
    normalizeLessonEmbedContent,
} from "../embed-url";

describe("canonical Bunny embeds", () => {
    test.each(["iframe", "player"])(
        "normalizes %s sharing URLs and preserves video/options",
        (host) => {
            expect(
                normalizeBunnyEmbedUrl(
                    `https://${host}.mediadelivery.net/play/755253/abc-def?autoplay=false&t=12#video`,
                ),
            ).toBe(
                "https://iframe.mediadelivery.net/embed/755253/abc-def?autoplay=false&t=12#video",
            );
        },
    );
    test("is idempotent and preserves signed embed parameters", () => {
        const url =
            "https://iframe.mediadelivery.net/embed/755253/abc?token=existing&expires=123";
        expect(normalizeBunnyEmbedUrl(url)).toBe(url);
    });
    test.each([
        "https://youtu.be/abc",
        "https://vimeo.com/123",
        "https://iframe.mediadelivery.net.evil.test/play/123/abc",
        "https://evil.test/play/123/abc",
        "https://user@iframe.mediadelivery.net/play/123/abc",
        "https://iframe.mediadelivery.net/play/123/abc/extra",
        "not a URL",
    ])("does not rewrite unrelated or malformed input: %s", (url) => {
        expect(normalizeBunnyEmbedUrl(url)).toBe(url);
    });
    test("only transforms embed content without mutating input", () => {
        const content = {
            value: "https://iframe.mediadelivery.net/play/123/abc",
            other: 1,
        };
        expect(normalizeLessonEmbedContent("embed", content)).toEqual({
            ...content,
            value: "https://iframe.mediadelivery.net/embed/123/abc",
        });
        expect(normalizeLessonEmbedContent("text", content)).toBe(content);
        expect(content.value).toContain("/play/");
        expect(normalizeLessonEmbedContent("embed", null)).toBeNull();
    });
});
