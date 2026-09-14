import { isEmbedContent, isTextContent } from "../content";

describe("lesson content at the API boundary", () => {
    it("recognizes each valid content format", () => {
        expect(
            isEmbedContent({
                value: "https://iframe.mediadelivery.net/embed/1/video",
            }),
        ).toBe(true);
        expect(isTextContent({ type: "doc", content: [] })).toBe(true);
    });

    it.each([
        undefined,
        null,
        "text",
        {},
        { value: 42 },
        { type: "doc", content: "broken" },
    ])("rejects invalid or missing content %p", (value) => {
        expect(isEmbedContent(value)).toBe(false);
        expect(isTextContent(value)).toBe(false);
    });

    it("does not treat a quiz or text document as an embed", () => {
        expect(isEmbedContent({ type: "doc", content: [] })).toBe(false);
        expect(
            isEmbedContent({
                questions: [],
                requiresPassingGrade: false,
                passingGrade: 0,
            }),
        ).toBe(false);
    });
});
