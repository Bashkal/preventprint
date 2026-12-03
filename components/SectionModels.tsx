"use client";

import { useId, useRef, useState } from "react";
import { Box, Download, Smartphone } from "lucide-react";
import { formatBytes } from "@/lib/models/format";
import type { SectionModel } from "@/lib/models/shared";
import { getDictionary, type Locale } from "@/lib/i18n";
import { ModelViewer } from "./ModelViewer";

/**
 * 3D models inside a blueprint section on the public page.
 * One model: shown directly. Several: one viewer with a tab per model, named after the model.
 */
export function SectionModels({ models, lang }: { models: SectionModel[]; lang: Locale }) {
  const t = getDictionary(lang).models;
  const [active, setActive] = useState(0);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  if (models.length === 0) return null;
  const current = models[Math.min(active, models.length - 1)];
  const multiple = models.length > 1;

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const last = models.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabsRef.current[next]?.focus();
  }

  return (
    <div className="mt-6">
      {multiple && (
        <div role="tablist" aria-label={t.tabs} className="mb-3 flex gap-1 overflow-x-auto rounded-xl bg-bg p-1">
          {models.map((m, i) => {
            const selected = i === active;
            return (
              <button
                key={m.id}
                ref={(el) => {
                  tabsRef.current[i] = el;
                }}
                id={`${baseId}-tab-${i}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                  selected ? "bg-card text-forest shadow-sm ring-1 ring-rule" : "text-ink-soft hover:bg-mint hover:text-forest"
                }`}
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                {m.title}
              </button>
            );
          })}
        </div>
      )}

      <figure
        id={`${baseId}-panel`}
        role={multiple ? "tabpanel" : undefined}
        aria-labelledby={multiple ? `${baseId}-tab-${active}` : undefined}
      >
        <ModelViewer src={current.glbUrl} alt={t.alt(current.title)} loadingText={t.loading} className="h-80 sm:h-96" />
        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span>
            {!multiple && <span className="font-semibold">{current.title}</span>}
            <span className={`${multiple ? "" : "ml-2 "}inline-flex items-center gap-1 text-sm text-ink-soft`}>
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              {t.hint}
            </span>
          </span>
          {current.stlUrl && (
            <a
              href={current.stlUrl}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {multiple ? t.downloadNamed(current.title) : t.download}
              {current.stlBytes ? ` (${formatBytes(current.stlBytes)})` : ""}
            </a>
          )}
        </figcaption>
      </figure>
    </div>
  );
}
