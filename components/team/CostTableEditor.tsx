"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardPaste, Plus, Table2, Trash2 } from "lucide-react";
import { saveCostItems } from "@/app/[lang]/team/actions";
import { COST_LIMITS, formatTL, parseAmount, parsePastedRows, type CostItem } from "@/lib/cost";
import { getDictionary, type Locale } from "@/lib/i18n";

/** What is typed in a row; numbers are read only when totalling or saving. */
type Row = { key: number; qty: string; name: string; price: string };

const toRow = (i: CostItem, key: number, lang: Locale): Row => ({
  key,
  qty: String(i.qty).replace(".", lang === "tr" ? "," : "."),
  name: i.name,
  price: String(i.unitPrice).replace(".", lang === "tr" ? "," : "."),
});

/** Spreadsheet-like parts table: quantity, part, unit price, line total, and the total at the bottom. */
export function CostTableEditor({
  lang,
  blueprintId,
  slug,
  items,
  canEdit,
}: {
  lang: Locale;
  blueprintId: string;
  slug: string;
  items: CostItem[];
  canEdit: boolean;
}) {
  const t = getDictionary(lang).cost;
  const router = useRouter();
  const nextKey = useRef(items.length + 1);
  const [rows, setRows] = useState<Row[]>(() =>
    items.length ? items.map((i, n) => toRow(i, n, lang)) : [{ key: 0, qty: "1", name: "", price: "" }],
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const tableRef = useRef<HTMLTableElement>(null);

  const newRow = (): Row => ({ key: nextKey.current++, qty: "1", name: "", price: "" });
  const isEmpty = (r: Row) => !r.name.trim() && !r.price.trim();
  const amount = (r: Row) => {
    const q = parseAmount(r.qty);
    const p = parseAmount(r.price);
    return Number.isFinite(q) && Number.isFinite(p) ? Math.round(q * p * 100) / 100 : null;
  };
  const total = rows.reduce((n, r) => n + (amount(r) ?? 0), 0);

  function change(rows: Row[]) {
    setRows(rows);
    setDirty(true);
    setSaved(false);
    setError("");
  }

  function update(key: number, field: "qty" | "name" | "price", value: string) {
    change(rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  function focusCell(rowIndex: number, col: number) {
    requestAnimationFrame(() => {
      tableRef.current?.querySelector<HTMLInputElement>(`[data-cell="${rowIndex}-${col}"]`)?.focus();
    });
  }

  /** Pasting several cells (from Excel or Google Sheets) fills rows from here down. */
  function onPaste(e: React.ClipboardEvent, index: number) {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\t") && !text.trim().includes("\n")) return; // a single value: normal paste
    const pasted = parsePastedRows(text);
    if (!pasted.length) return;
    e.preventDefault();
    const before = rows.slice(0, index);
    const after = rows.slice(index).filter((r) => !isEmpty(r));
    const added = pasted.map((p) => toRow(p, nextKey.current++, lang));
    change([...before, ...added, ...after].slice(0, COST_LIMITS.rows));
  }

  /** Enter moves down; on the last row it adds a new one. */
  function onKeyDown(e: React.KeyboardEvent, index: number, col: number) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (index === rows.length - 1) {
      if (rows.length >= COST_LIMITS.rows) return;
      change([...rows, newRow()]);
    }
    focusCell(index + 1, col);
  }

  function save() {
    const filled = rows.filter((r) => !isEmpty(r));
    const items: CostItem[] = [];
    for (const [i, r] of filled.entries()) {
      const qty = parseAmount(r.qty || "1");
      const unitPrice = parseAmount(r.price);
      if (!r.name.trim()) return setError(t.rowError(i + 1, t.needName));
      if (!Number.isFinite(qty) || qty <= 0) return setError(t.rowError(i + 1, t.needQty));
      if (!Number.isFinite(unitPrice) || unitPrice < 0) return setError(t.rowError(i + 1, t.needPrice));
      items.push({ qty, name: r.name.trim(), unitPrice });
    }
    start(async () => {
      const res = await saveCostItems({ lang, blueprintId, slug, items });
      if (res.error) return setError(res.error);
      setDirty(false);
      setSaved(true);
      router.refresh();
    });
  }

  const cell = "w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 outline-none hover:border-rule focus:border-leaf focus:bg-white";

  return (
    <div className="mt-6 border-t border-rule pt-6">
      <h3 className="flex items-center gap-2 font-semibold">
        <Table2 className="h-5 w-5 text-leaf" aria-hidden="true" />
        {t.title}
      </h3>
      <p className="mt-1 max-w-[65ch] text-sm text-ink-soft">{canEdit ? t.editHelp : t.readOnly}</p>

      <div className="mt-4 overflow-x-auto rounded-xl border border-rule bg-card">
        <table ref={tableRef} className="w-full min-w-[34rem] border-collapse text-[15px]">
          <thead>
            <tr className="bg-bg text-left text-sm text-ink-soft">
              <th scope="col" className="w-12 px-3 py-2 font-semibold">#</th>
              <th scope="col" className="w-24 px-3 py-2 font-semibold">{t.qty}</th>
              <th scope="col" className="px-3 py-2 font-semibold">{t.part}</th>
              <th scope="col" className="w-36 px-3 py-2 text-right font-semibold">{t.unitPrice}</th>
              <th scope="col" className="w-36 px-3 py-2 text-right font-semibold">{t.amount}</th>
              {canEdit && <th scope="col" className="w-10"><span className="sr-only">{t.remove}</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const a = amount(r);
              return (
                <tr key={r.key} className="border-t border-rule">
                  <td className="px-3 py-1 text-sm text-ink-soft tabular-nums">{i + 1}</td>
                  <td className="px-1 py-1">
                    <input
                      data-cell={`${i}-0`}
                      value={r.qty}
                      disabled={!canEdit}
                      inputMode="decimal"
                      aria-label={`${t.qty} ${i + 1}`}
                      onChange={(e) => update(r.key, "qty", e.target.value)}
                      onPaste={(e) => onPaste(e, i)}
                      onKeyDown={(e) => onKeyDown(e, i, 0)}
                      className={`${cell} tabular-nums`}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      data-cell={`${i}-1`}
                      value={r.name}
                      disabled={!canEdit}
                      maxLength={COST_LIMITS.name}
                      placeholder={i === 0 ? t.partPlaceholder : ""}
                      aria-label={`${t.part} ${i + 1}`}
                      onChange={(e) => update(r.key, "name", e.target.value)}
                      onPaste={(e) => onPaste(e, i)}
                      onKeyDown={(e) => onKeyDown(e, i, 1)}
                      className={cell}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      data-cell={`${i}-2`}
                      value={r.price}
                      disabled={!canEdit}
                      inputMode="decimal"
                      placeholder={i === 0 ? "0,00" : ""}
                      aria-label={`${t.unitPrice} ${i + 1}`}
                      onChange={(e) => update(r.key, "price", e.target.value)}
                      onPaste={(e) => onPaste(e, i)}
                      onKeyDown={(e) => onKeyDown(e, i, 2)}
                      className={`${cell} text-right tabular-nums`}
                    />
                  </td>
                  <td className="px-3 py-1 text-right tabular-nums">
                    {a === null ? (r.price.trim() ? <span className="text-[#b4432f]">?</span> : "") : formatTL(a, lang)}
                  </td>
                  {canEdit && (
                    <td className="px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => change(rows.length > 1 ? rows.filter((x) => x.key !== r.key) : [newRow()])}
                        aria-label={`${t.remove} ${i + 1}`}
                        className="rounded-md p-1.5 text-ink-soft hover:bg-mint hover:text-[#b4432f]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-forest bg-mint font-bold">
              <td colSpan={4} className="px-3 py-2.5 text-right">{t.total}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{formatTL(Math.round(total * 100) / 100, lang)}</td>
              {canEdit && <td />}
            </tr>
          </tfoot>
        </table>
      </div>

      {canEdit && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              change([...rows, newRow()]);
              focusCell(rows.length, 1);
            }}
            disabled={rows.length >= COST_LIMITS.rows}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-forest ring-1 ring-rule hover:bg-mint"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.addRow}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className="rounded-full bg-forest px-5 py-2 text-sm font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
          >
            {pending ? t.saving : t.save}
          </button>
          <span className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
            {t.pasteHint}
          </span>
          {error && (
            <p role="alert" className="w-full text-sm font-medium text-[#b4432f]">
              {error}
            </p>
          )}
          {!error && dirty && <p className="w-full text-sm text-ink-soft">{t.unsaved}</p>}
          {!error && saved && !dirty && (
            <p role="status" className="inline-flex w-full items-center gap-1.5 text-sm font-medium text-leaf">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t.saved}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
