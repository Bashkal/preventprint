"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MEDIA, SETTINGS, type Blueprint, type Medium, type Setting } from "@/lib/blueprints";
import { BlueprintCard } from "./BlueprintRow";
import { formatNumber, getDictionary, href, type Locale } from "@/lib/i18n";

const BUDGETS = ["500", "1000", "2000"];

export function BlueprintFilters({ blueprints, lang }: { blueprints: Blueprint[]; lang: Locale }) {
  const dict = getDictionary(lang);
  const t = dict.list;
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const medium = (params.get("medium") ?? "") as Medium | "";
  const setting = (params.get("setting") ?? "") as Setting | "";
  const budget = params.get("budget") ?? "";

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const results = blueprints.filter(
    (b) =>
      (!medium || b.medium === medium) &&
      (!setting || b.setting.includes(setting)) &&
      (!budget || (b.costTry !== null && b.costTry <= Number(budget))),
  );

  const active = medium || setting || budget;

  return (
    <>
      <form className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
        <Select label={t.medium} value={medium} onChange={(v) => update("medium", v)}>
          <option value="">{t.allMedia}</option>
          {MEDIA.map((m) => (
            <option key={m.id} value={m.id}>
              {dict.media[m.id].name}
            </option>
          ))}
        </Select>
        <Select label={t.setting} value={setting} onChange={(v) => update("setting", v)}>
          <option value="">{t.allSettings}</option>
          {SETTINGS.map((s) => (
            <option key={s.id} value={s.id}>
              {dict.settings[s.id]}
            </option>
          ))}
        </Select>
        <Select label={t.budget} value={budget} onChange={(v) => update("budget", v)}>
          <option value="">{t.anyBudget}</option>
          {BUDGETS.map((b) => (
            <option key={b} value={b}>
              {t.upTo(formatNumber(Number(b), lang))}
            </option>
          ))}
        </Select>
      </form>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2 text-sm text-ink-soft">
        <p aria-live="polite">
          {dict.common.blueprints(results.length)}
        </p>
        {active && (
          <button type="button" className="text-leaf underline" onClick={() => router.replace(pathname, { scroll: false })}>
            {t.clear}
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {results.map((b) => (
            <BlueprintCard key={b.slug} b={b} lang={lang} />
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-rule bg-card p-8">
          <p className="font-semibold">{t.emptyTitle}</p>
          <p className="mt-1 text-ink-soft">
            {t.emptyBefore}{" "}
            <a href={href(lang, "/contribute")} className="text-leaf underline">
              {t.emptyLink}
            </a>
            {t.emptyAfter.startsWith(".") ? "" : " "}
            {t.emptyAfter}
          </p>
        </div>
      )}
    </>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full rounded-lg border border-rule bg-bg px-3 py-2.5 text-base font-normal text-ink"
      >
        {children}
      </select>
    </label>
  );
}
