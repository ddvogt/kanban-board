// Packing a card's tags (FR-031): the top row wraps like text around the due date and the requester
// at its right, so a long tag can leave a gap at the end of a line. Reordering them first-fit,
// longest first, often needs fewer lines.

/** Width of line k: the given widths in turn (beside the due date, the requester), then the last one. */
const lineWidth = (widths: number[], k: number) => widths[Math.min(k, widths.length - 1)];

/** Lines a row of items takes: `lead` px are already used on the first line, `gap` between items. */
export function lineCount(widths: number[], lead: number, lineWidths: number[], gap: number): number {
  let line = 0;
  let used = lead;
  for (const w of widths) {
    if (used + (used ? gap : 0) + w <= lineWidth(lineWidths, line)) {
      used += (used ? gap : 0) + w;
      continue;
    }
    // next line; one too narrow for it (beside the due date or requester) stays empty, as in the browser
    do line++;
    while (w > lineWidth(lineWidths, line) && line < lineWidths.length - 1);
    used = w;
  }
  return line + 1;
}

/** The tags' indices in a tighter order, or null when that saves no line (keep the file's order). */
export function packOrder(widths: number[], lead: number, lineWidths: number[], gap: number): number[] | null {
  if (widths.some((w) => w > Math.max(...lineWidths))) return null; // one tag fills a line anyway
  const lines: { used: number; items: number[] }[] = [{ used: lead, items: [] }];
  const longestFirst = widths.map((_, i) => i).sort((a, b) => widths[b] - widths[a] || a - b);
  for (const i of longestFirst) {
    let k = lines.findIndex((l, k) => l.used + (l.used ? gap : 0) + widths[i] <= lineWidth(lineWidths, k));
    if (k < 0) {
      k = lines.length;
      while (widths[i] > lineWidth(lineWidths, k) && k < lineWidths.length - 1) k++;
      while (lines.length <= k) lines.push({ used: 0, items: [] });
    }
    lines[k].used += (lines[k].used ? gap : 0) + widths[i];
    lines[k].items.push(i);
  }
  return lines.length < lineCount(widths, lead, lineWidths, gap) ? lines.flatMap((l) => l.items) : null;
}
