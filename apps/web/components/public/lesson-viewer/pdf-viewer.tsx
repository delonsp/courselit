import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";

import { loadPdfRenderer } from "@/lib/pdf/preview";
const button =
    "inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground";

export default function PdfViewer({
    file,
    filename = "document.pdf",
}: {
    file: string;
    filename?: string;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [status, setStatus] = useState<"loading" | "ready" | "error">(
        "loading",
    );
    const [pages, setPages] = useState(0);

    useEffect(() => {
        let cancelled = false;
        let loading: PDFDocumentLoadingTask | undefined;
        let rendering: RenderTask | undefined;
        setStatus("loading");
        setPages(0);
        async function preview() {
            try {
                // Self-hosted legacy build includes browser compatibility polyfills.
                // Loading only in the browser avoids native PDF/Node dependencies in SSR.
                const createLoadingTask = await loadPdfRenderer();
                if (cancelled) return;
                loading = createLoadingTask(file);
                const pdf = await loading.promise;
                if (cancelled) return;
                const page = await pdf.getPage(1);
                if (cancelled || !canvas.current) return;
                const original = page.getViewport({ scale: 1 });
                const scale = Math.min(
                    1152 / original.width,
                    4096 / original.height,
                );
                const viewport = page.getViewport({ scale });
                const element = canvas.current;
                element.width = Math.ceil(viewport.width);
                element.height = Math.ceil(viewport.height);
                rendering = page.render({ canvas: element, viewport });
                await rendering.promise;
                if (!cancelled) {
                    setPages(pdf.numPages);
                    setStatus("ready");
                }
            } catch {
                if (!cancelled) setStatus("error");
            }
        }
        void preview();
        return () => {
            cancelled = true;
            rendering?.cancel();
            if (loading) void loading.destroy().catch(() => {});
        };
    }, [file]);

    return (
        <section aria-label="Documento PDF" className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
                <a
                    href={file}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={button}
                >
                    Abrir PDF
                </a>
                <a
                    href={file}
                    download={filename}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={button}
                >
                    Baixar PDF
                </a>
            </div>
            {status === "loading" && (
                <p role="status" className="text-sm text-muted-foreground">
                    Carregando prévia do PDF…
                </p>
            )}
            {status === "error" && (
                <p role="status" className="text-sm text-muted-foreground">
                    Não foi possível carregar a prévia. Use “Abrir PDF” ou
                    “Baixar PDF” acima.
                </p>
            )}
            <figure hidden={status !== "ready"} className="mx-auto max-w-3xl">
                <canvas
                    ref={canvas}
                    role="img"
                    aria-label="Prévia da primeira página do PDF"
                    className="block h-auto w-full rounded border bg-white"
                />
                <figcaption className="mt-2 text-center text-sm text-muted-foreground">
                    Prévia da página 1 de {pages}. Abra o PDF para ler todas as
                    páginas.
                </figcaption>
            </figure>
        </section>
    );
}
