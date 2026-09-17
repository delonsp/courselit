import type { PDFDocumentLoadingTask } from "pdfjs-dist";
const assets = "/pdfjs/6.3.289";
export async function loadPdfRenderer(): Promise<
    (url: string) => PDFDocumentLoadingTask
> {
    const pdfjs: typeof import("pdfjs-dist") = await import(
        /* webpackIgnore: true */ `${assets}/pdf.min.mjs`
    );
    pdfjs.GlobalWorkerOptions.workerSrc = `${assets}/pdf.worker.min.mjs`;
    return (url) =>
        pdfjs.getDocument({
            url,
            cMapUrl: `${assets}/cmaps/`,
            cMapPacked: true,
            standardFontDataUrl: `${assets}/standard_fonts/`,
            wasmUrl: `${assets}/wasm/`,
        });
}
