import { costTotal, formatTL, lineTotal, type CostItem } from "@/lib/cost";
import { formatNumber, getDictionary, type Locale } from "@/lib/i18n";

/** Parts list with prices and the total, under the Cost and adoption text on the public page. */
export function CostTable({ items, lang }: { items: CostItem[]; lang: Locale }) {
  if (items.length === 0) return null;
  const t = getDictionary(lang).cost;
  return (
    <div className="mt-6 overflow-x-auto rounded-xl border border-rule">
      <table className="w-full min-w-[30rem] border-collapse text-[15px]">
        <caption className="sr-only">{t.title}</caption>
        <thead>
          <tr className="bg-bg text-left text-sm text-ink-soft">
            <th scope="col" className="w-20 px-4 py-2.5 font-semibold">{t.qty}</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">{t.part}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-semibold">{t.unitPrice}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-semibold">{t.amount}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={n} className="border-t border-rule">
              <td className="px-4 py-2.5 tabular-nums">{formatNumber(i.qty, lang)}</td>
              <td className="px-4 py-2.5">{i.name}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{formatTL(i.unitPrice, lang)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{formatTL(lineTotal(i), lang)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-forest bg-mint font-bold">
            <th scope="row" colSpan={3} className="px-4 py-3 text-right">{t.total}</th>
            <td className="px-4 py-3 text-right tabular-nums">{formatTL(costTotal(items), lang)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
