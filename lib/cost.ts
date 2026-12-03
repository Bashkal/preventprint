// Parts table of the Cost and adoption section. Safe for client components.

import type { Locale } from "./i18n/config";

export type CostItem = { qty: number; name: string; unitPrice: number };

export const COST_LIMITS = { rows: 100, name: 120, qty: 10_000, price: 10_000_000 };

/**
 * Reads what people type or paste: "1.234,50", "1234.50", "1 234", "350 TL", "₺350".
 * A single comma or dot followed by 1–2 digits is the decimal mark. Returns NaN if it is not a number.
 */
export function parseAmount(input: string | number): number {
  if (typeof input === "number") return input;
  let s = input.replace(/\s|TL|₺|tl/g, "");
  if (!s) return NaN;
  if (s.includes(",") && s.includes(".")) {
    // The later one is the decimal mark
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = /,\d{1,2}$/.test(s) ? s.replace(/\.(?=.*,)/g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if ((s.match(/\./g) ?? []).length > 1 || /\.\d{3}$/.test(s)) {
    s = s.replace(/\./g, ""); // 1.234 or 1.234.567 = thousands
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

export const lineTotal = (i: CostItem) => Math.round(i.qty * i.unitPrice * 100) / 100;
export const costTotal = (items: CostItem[]) => Math.round(items.reduce((n, i) => n + lineTotal(i), 0) * 100) / 100;

/** "1.234,50 TL" (tr) / "1,234.50 TL" (en); whole numbers without decimals. */
export function formatTL(n: number, lang: Locale) {
  const whole = Number.isInteger(n);
  return `${n.toLocaleString(lang === "tr" ? "tr-TR" : "en-GB", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })} TL`;
}

/** Rows pasted from Excel / Google Sheets: "qty<TAB>part<TAB>price", or "part<TAB>price". Header rows are skipped. */
export function parsePastedRows(text: string): CostItem[] {
  const rows: CostItem[] = [];
  for (const line of text.replace(/\r/g, "").split("\n")) {
    const cells = line.split("\t").map((c) => c.trim());
    if (cells.every((c) => !c)) continue;
    let qty = 1, name = "", price = NaN;
    if (cells.length >= 3) {
      qty = parseAmount(cells[0]);
      name = cells[1];
      price = parseAmount(cells[2]);
    } else if (cells.length === 2) {
      name = cells[0];
      price = parseAmount(cells[1]);
    } else continue;
    if (!name || !Number.isFinite(qty) || !Number.isFinite(price)) continue; // e.g. a header row
    rows.push({ qty, name: name.slice(0, COST_LIMITS.name), unitPrice: price });
  }
  return rows;
}
