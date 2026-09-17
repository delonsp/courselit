/** @jest-environment jsdom */
import React from "react";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import EmbedViewer from "../embed-viewer";
const originalFetch = global.fetch;
afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
});
test("a missing library key still uses an embed, never the sharing page", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 });
    render(
        <EmbedViewer
            content={{
                value: "https://iframe.mediadelivery.net/play/755253/abc",
            }}
            lessonId="lesson"
        />,
    );
    await waitFor(() =>
        expect(screen.getByTitle("Video player").getAttribute("src")).toBe(
            "https://iframe.mediadelivery.net/embed/755253/abc",
        ),
    );
});
test("signed playback is preserved when a library key exists", async () => {
    const url =
        "https://iframe.mediadelivery.net/embed/755253/abc?token=valid&expires=9999999999";
    global.fetch = jest
        .fn()
        .mockResolvedValue({ ok: true, json: async () => ({ url }) });
    render(
        <EmbedViewer
            content={{
                value: "https://iframe.mediadelivery.net/play/755253/abc",
            }}
            lessonId="lesson"
        />,
    );
    await waitFor(() =>
        expect(screen.getByTitle("Video player").getAttribute("src")).toBe(url),
    );
});
