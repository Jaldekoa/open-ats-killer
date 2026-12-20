import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CV_SHEET_CSS } from "../lib/cvSheetCss";
import { A4_HEIGHT_PX, A4_WIDTH_PX, PAGE_GAP_PX, paginateSheet, waitForImages } from "../lib/paginate";
import type { CVData, CvLang } from "../lib/types";
import CVDocument from "./CVDocument";

export default function CVPreview({
  cv,
  foto,
  lang,
  onPageCount,
}: {
  cv: CVData;
  foto?: string;
  lang: CvLang;
  onPageCount?: (n: number) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.62);
  const [stackH, setStackH] = useState(A4_HEIGHT_PX);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, Math.max(0.25, (el.clientWidth - 16) / A4_WIDTH_PX)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const source = sourceRef.current;
    const stack = stackRef.current;
    if (!source || !stack) return;
    let cancelled = false;

    const run = async () => {
      await waitForImages(source);
      if (cancelled) return;
      stack.replaceChildren();
      const pages = paginateSheet(source);
      const total = Math.max(1, pages.length);
      pages.forEach((page, i) => {
        const item = document.createElement("div");
        item.className = "cv-page-item";
        item.style.marginBottom = `${PAGE_GAP_PX}px`;
        page.style.boxShadow = "0 16px 50px rgba(15, 23, 42, 0.1)";
        item.appendChild(page);
        if (total > 1) {
          const cap = document.createElement("p");
          cap.className = "cv-page-label";
          cap.textContent = `Página ${i + 1} / ${total}`;
          item.appendChild(cap);
        }
        stack.appendChild(item);
      });
      setStackH(stack.scrollHeight || total * (A4_HEIGHT_PX + PAGE_GAP_PX + 24));
      onPageCount?.(total);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [cv, foto, lang, onPageCount]);

  return (
    <>
      <style>{CV_SHEET_CSS}</style>
      <article
        ref={sourceRef}
        className="cv-sheet cv-sheet-source"
        style={{
          position: "fixed",
          left: -10000,
          top: 0,
          minHeight: "297mm",
          boxShadow: "none",
          pointerEvents: "none",
        }}
        aria-hidden="true"
      >
        <CVDocument cv={cv} foto={foto} lang={lang} />
      </article>
      <div ref={frame} className="flex justify-center overflow-auto bg-transparent p-2">
        <div style={{ height: stackH * scale, width: A4_WIDTH_PX * scale }} className="relative overflow-hidden">
          <div
            ref={stackRef}
            className="origin-top"
            style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: A4_WIDTH_PX }}
          />
        </div>
      </div>
    </>
  );
}
