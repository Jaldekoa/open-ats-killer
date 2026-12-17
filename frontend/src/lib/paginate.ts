/** A4 at 96 dpi. Keep in sync with `.cv-sheet` (210mm × 297mm). */
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
export const PAGE_GAP_PX = 16;

export function packPageBreaks(heights: number[], maxHeight: number): number[][] {
  const pages: number[][] = [];
  let current: number[] = [];
  let used = 0;
  heights.forEach((h, i) => {
    const size = Math.max(0, h);
    if (current.length > 0 && used + size > maxHeight) {
      pages.push(current);
      current = [];
      used = 0;
    }
    current.push(i);
    used += size;
  });
  if (current.length) pages.push(current);
  return pages;
}

export function waitForImages(root: ParentNode): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
    ),
  ).then(() => undefined);
}

function makePage(doc: Document): HTMLElement {
  const page = doc.createElement("article");
  page.className = "cv-sheet cv-sheet-page";
  page.style.width = "210mm";
  page.style.height = "297mm";
  page.style.minHeight = "297mm";
  page.style.maxHeight = "297mm";
  page.style.overflow = "hidden";
  return page;
}

function overflows(page: HTMLElement): boolean {
  return page.scrollHeight > page.clientHeight + 1;
}

function headingText(el: Element | null): string {
  return (el?.textContent || "").trim();
}

function lastSection(page: HTMLElement): HTMLElement | null {
  const last = page.lastElementChild as HTMLElement | null;
  return last?.classList.contains("cv-section") ? last : null;
}

function measureRoot(doc: Document): HTMLElement {
  const id = "cv-paginate-root";
  let root = doc.getElementById(id) as HTMLElement | null;
  if (!root) {
    root = doc.createElement("div");
    root.id = id;
    root.setAttribute("aria-hidden", "true");
    root.style.cssText = "position:fixed;left:-10000px;top:0;width:210mm;pointer-events:none;";
    doc.body.appendChild(root);
  }
  return root;
}

type Unit =
  | { kind: "block"; node: HTMLElement }
  | { kind: "item"; node: HTMLElement; heading: HTMLElement | null };

function unitsFrom(source: HTMLElement, doc: Document): Unit[] {
  const units: Unit[] = [];
  for (const child of Array.from(source.children) as HTMLElement[]) {
    if (!child.classList.contains("cv-section")) {
      units.push({ kind: "block", node: doc.importNode(child, true) });
      continue;
    }
    const heading = child.querySelector(":scope > .cv-section-head") as HTMLElement | null;
    const items = Array.from(child.children).filter((n) => n !== heading) as HTMLElement[];
    if (items.length === 0) {
      units.push({ kind: "block", node: doc.importNode(child, true) });
      continue;
    }
    for (const item of items) {
      units.push({
        kind: "item",
        node: doc.importNode(item, true),
        heading: heading ? (doc.importNode(heading, true) as HTMLElement) : null,
      });
    }
  }
  return units;
}

function appendItem(page: HTMLElement, unit: Extract<Unit, { kind: "item" }>): HTMLElement {
  const doc = page.ownerDocument;
  let section = lastSection(page);
  const same = headingText(section?.querySelector(":scope > .cv-section-head") ?? null) === headingText(unit.heading);
  if (!section || !same) {
    section = doc.createElement("section");
    section.className = "cv-section";
    if (unit.heading) section.appendChild(unit.heading.cloneNode(true) as HTMLElement);
    page.appendChild(section);
  }
  section.appendChild(unit.node);
  return section;
}

/**
 * Split a growing `.cv-sheet` into fixed A4 pages, keeping section items intact.
 * Pages are detached from the document; the caller inserts them.
 */
export function paginateSheet(source: HTMLElement, doc: Document = source.ownerDocument): HTMLElement[] {
  const root = measureRoot(doc);
  const pages: HTMLElement[] = [];
  let page = makePage(doc);
  root.appendChild(page);

  const startPage = () => {
    pages.push(page);
    page = makePage(doc);
    root.appendChild(page);
  };

  for (const unit of unitsFrom(source, doc)) {
    if (unit.kind === "block") {
      page.appendChild(unit.node);
      if (overflows(page) && page.childElementCount > 1) {
        page.removeChild(unit.node);
        startPage();
        page.appendChild(unit.node);
      }
      continue;
    }

    const section = appendItem(page, unit);
    if (overflows(page) && (page.childElementCount > 1 || section.childElementCount > 2)) {
      unit.node.remove();
      if (section.childElementCount <= 1) section.remove();
      if (page.childElementCount > 0) startPage();
      appendItem(page, unit);
    }
  }

  pages.push(page);
  for (const p of pages) p.remove();
  return pages.filter((p) => p.childElementCount > 0);
}
