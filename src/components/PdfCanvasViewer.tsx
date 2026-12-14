import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export function PdfCanvasViewer({ data }: { data: ArrayBuffer }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const renderTasks: Array<{ cancel: () => void }> = [];
    const loadingTask = pdfjsLib.getDocument({ data: data.slice(0) });

    const renderPdf = async () => {
      const container = containerRef.current;
      if (!container) return;
      container.replaceChildren();
      setError(null);

      try {
        const pdf = await loadingTask.promise;
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: 1.35 });
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (!context) continue;

          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          canvas.className = "mx-auto mb-4 max-w-full rounded border bg-background shadow-sm";
          container.appendChild(canvas);

          const renderTask = page.render({ canvasContext: context, viewport } as any);
          renderTasks.push(renderTask);
          await renderTask.promise;
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "PDF kon niet worden weergegeven");
        }
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      renderTasks.forEach((task) => task.cancel());
      loadingTask.destroy();
    };
  }, [data]);

  return (
    <div className="max-h-[78vh] overflow-auto bg-muted/20 p-3">
      {error ? (
        <div className="flex h-60 items-center justify-center text-sm text-destructive">{error}</div>
      ) : null}
      <div ref={containerRef} />
    </div>
  );
}

export default PdfCanvasViewer;
