/** @jest-environment jsdom */
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import PdfViewer from "../pdf-viewer";
import { loadPdfRenderer } from "@/lib/pdf/preview";
jest.mock("@/lib/pdf/preview", () => ({ loadPdfRenderer: jest.fn() }));
const mocked = loadPdfRenderer as jest.Mock;
beforeEach(() => mocked.mockReset());
it("keeps opening and downloading available while loading or after a preview failure", async () => {
    mocked.mockRejectedValue(new Error("unavailable"));
    const { container } = render(
        <PdfViewer file="https://files.test/guide.pdf" filename="guide.pdf" />,
    );
    expect(
        screen.getByRole("link", { name: "Abrir PDF" }).getAttribute("href"),
    ).toBe("https://files.test/guide.pdf");
    expect(
        screen
            .getByRole("link", { name: "Baixar PDF" })
            .getAttribute("download"),
    ).toBe("guide.pdf");
    await waitFor(() =>
        expect(screen.getByRole("status").textContent).toContain(
            "Não foi possível",
        ),
    );
    expect(container.querySelector("iframe")).toBeNull();
});
it("renders the first page, reports total pages, and releases resources on navigation", async () => {
    const destroy = jest.fn().mockResolvedValue(undefined),
        cancel = jest.fn();
    const renderPage = jest
        .fn()
        .mockReturnValue({ promise: Promise.resolve(), cancel });
    const getPage = jest.fn().mockResolvedValue({
        getViewport: ({ scale }) => ({
            width: 600 * scale,
            height: 800 * scale,
        }),
        render: renderPage,
    });
    mocked.mockResolvedValue(() => ({
        promise: Promise.resolve({ numPages: 28, getPage }),
        destroy,
    }));
    const view = render(<PdfViewer file="https://files.test/guide.pdf" />);
    await screen.findByText(/Prévia da página 1 de 28/);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(getPage).toHaveBeenCalledWith(1);
    expect(renderPage).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("img").getAttribute("width")).toBe("1152");
    view.unmount();
    expect(cancel).toHaveBeenCalled();
    expect(destroy).toHaveBeenCalled();
});
