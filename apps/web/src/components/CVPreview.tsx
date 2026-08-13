import { useEffect, useRef, useState } from "react";
import { CV_SHEET_CSS } from "../lib/cvSheetCss";
import type { CVData, CvLang } from "../lib/types";
import CVDocument from "./CVDocument";

export default function CVPreview({
  cv,
  foto,
  lang,
}: {
  cv: CVData;
  foto?: string;
  lang: CvLang;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.62);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, Math.max(0.38, (el.clientWidth - 16) / 794)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <style>{CV_SHEET_CSS}</style>
      <div ref={frame} className="flex justify-center overflow-auto bg-transparent p-2">
        <div style={{ height: 1123 * scale }} className="relative">
          <article className="cv-sheet origin-top" style={{ transform: `scale(${scale})`, transformOrigin: "top center", boxShadow: "0 16px 50px rgba(15, 23, 42, 0.1)", minHeight: "297mm" }}>
            <CVDocument cv={cv} foto={foto} lang={lang} />
          </article>
        </div>
      </div>
    </>
  );
}
