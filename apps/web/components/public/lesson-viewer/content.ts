import type { TextEditorContent } from "@courselit/common-models";

export function isEmbedContent(content: unknown): content is { value: string } {
    return (
        !!content &&
        typeof content === "object" &&
        "value" in content &&
        typeof content.value === "string"
    );
}

export function isTextContent(content: unknown): content is TextEditorContent {
    return (
        !!content &&
        typeof content === "object" &&
        "type" in content &&
        content.type === "doc" &&
        "content" in content &&
        Array.isArray(content.content) &&
        content.content.every(
            (node) =>
                !!node && typeof node === "object" && !Array.isArray(node),
        )
    );
}
