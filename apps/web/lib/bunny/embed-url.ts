/** Shared browser/server normalization. Never rewrites other video providers. */
export function normalizeBunnyEmbedUrl(value: string): string {
    try {
        const url = new URL(value.trim());
        if (
            !["https:", "http:"].includes(url.protocol) ||
            !["iframe.mediadelivery.net", "player.mediadelivery.net"].includes(
                url.hostname,
            ) ||
            url.username ||
            url.password ||
            url.port
        )
            return value;
        const match = url.pathname.match(
            /^\/(?:play|embed)\/(\d+)\/([A-Za-z0-9-]+)\/?$/,
        );
        if (!match) return value;
        url.protocol = "https:";
        url.hostname = "iframe.mediadelivery.net";
        url.pathname = `/embed/${match[1]}/${match[2]}`;
        return url.toString();
    } catch {
        return value;
    }
}

export function normalizeLessonEmbedContent(type: string, content: any): any {
    if (
        type.toLowerCase() !== "embed" ||
        !content ||
        typeof content.value !== "string"
    )
        return content;
    return { ...content, value: normalizeBunnyEmbedUrl(content.value) };
}
