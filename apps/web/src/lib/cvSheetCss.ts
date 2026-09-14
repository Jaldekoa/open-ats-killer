/** Estilos del CV en hex/px. Sin oklch ni Tailwind: preview y PDF comparten esto. */
export const CV_SHEET_CSS = `
.cv-sheet {
  box-sizing: border-box;
  width: 210mm;
  padding: 14mm 16mm;
  background: #ffffff;
  color: #111111;
  font-family: "Source Sans 3", "Segoe UI", Helvetica, Arial, sans-serif;
  font-size: 12.5px;
  line-height: 1.4;
  letter-spacing: 0;
  word-spacing: 0;
}
.cv-sheet-page {
  height: 297mm;
  min-height: 297mm;
  max-height: 297mm;
  overflow: hidden;
}
.cv-sheet-page > .cv-section:first-child {
  margin-top: 0;
}
.cv-sheet *,
.cv-sheet *::before,
.cv-sheet *::after {
  box-sizing: border-box;
}
.cv-header {
  display: flex;
  align-items: center;
  gap: 20px;
}
.cv-header.is-plain {
  display: block;
  text-align: center;
}
.cv-photo {
  flex: 0 0 88px;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid #d4d4d4;
}
.cv-header-text {
  min-width: 0;
  flex: 1 1 auto;
}
.cv-name {
  margin: 0;
  font-size: 26px;
  font-weight: 400;
  line-height: 1.2;
  letter-spacing: 0;
}
.cv-name-rest {
  font-weight: 800;
}
.cv-role {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}
.cv-contact {
  margin: 6px 0 0;
  font-size: 10.5px;
  line-height: 1.4;
  color: #6b7280;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.cv-section {
  margin-top: 16px;
}
.cv-section-head {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  margin: 0 0 8px;
}
.cv-section-head h2 {
  margin: 0;
  flex: 0 0 auto;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.2;
  color: #111111;
}
.cv-rule {
  flex: 1 1 auto;
  height: 2px;
  margin: 0 0 5px;
  background: #1f2937;
}
.cv-item {
  margin: 0 0 11px;
  break-inside: avoid;
}
.cv-item:last-child {
  margin-bottom: 0;
}
.cv-line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  column-gap: 12px;
  align-items: start;
}
.cv-line-left {
  min-width: 0;
}
.cv-line-right {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 11px;
  line-height: 1.3;
  color: #6b7280;
}
.cv-item h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.3;
  color: #111111;
  overflow-wrap: break-word;
}
.cv-muted {
  margin: 1px 0 0;
  font-size: 12px;
  line-height: 1.35;
  color: #4b5563;
}
.cv-desc {
  margin: 3px 0 0;
  font-size: 12.5px;
  line-height: 1.4;
}
.cv-item ul {
  margin: 4px 0 0;
  padding: 0 0 0 18px;
}
.cv-item li {
  margin: 2px 0;
  font-size: 12.5px;
  line-height: 1.4;
}
.cv-skills {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.cv-skills td {
  padding: 2px 0;
  vertical-align: top;
  line-height: 1.4;
}
.cv-skills td:first-child {
  width: 30%;
  padding-right: 12px;
  font-weight: 700;
}
`;
