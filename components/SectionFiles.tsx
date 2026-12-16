"use client";

import { useId, useRef, useState } from "react";
import { Check, Code2, Copy, Cpu, Download, ExternalLink, Image as ImageIcon, Maximize2, Wrench } from "lucide-react";
import { formatBytes } from "@/lib/models/format";
import { toolUrlFor, wokwiProjectUrl, type AppFile } from "@/lib/models/shared";
import { getDictionary, type Locale } from "@/lib/i18n";

const ICONS = { image: ImageIcon, code: Code2, wokwi: Cpu, tool: Wrench };

/**
 * Application and code files on the public page: wiring images, code in an editor-like view
 * (download gives the original file), the Wokwi simulation and the site's own tools. Several files: one tab each.
 */
export function SectionFiles({ files, lang }: { files: AppFile[]; lang: Locale }) {
  const t = getDictionary(lang).files;
  const [active, setActive] = useState(0);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  if (files.length === 0) return null;
  const current = files[Math.min(active, files.length - 1)];
  const multiple = files.length > 1;

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const last = files.length - 1;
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
          {files.map((f, i) => {
            const selected = i === active;
            const Icon = ICONS[f.kind];
            return (
              <button
                key={f.id}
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
                <Icon className="h-4 w-4" aria-hidden="true" />
                {f.title}
              </button>
            );
          })}
        </div>
      )}

      <div
        id={`${baseId}-panel`}
        role={multiple ? "tabpanel" : undefined}
        aria-labelledby={multiple ? `${baseId}-tab-${active}` : undefined}
      >
        {current.kind === "image" && <ImageFile file={current} lang={lang} showTitle={!multiple} />}
        {current.kind === "code" && <CodeFile key={current.id} file={current} lang={lang} />}
        {current.kind === "wokwi" && <WokwiFile file={current} lang={lang} />}
        {current.kind === "tool" && <ToolFile file={current} lang={lang} />}
      </div>
    </div>
  );
}

function ImageFile({ file, lang, showTitle }: { file: AppFile; lang: Locale; showTitle: boolean }) {
  const t = getDictionary(lang).files;
  return (
    <figure>
      <a href={file.url} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl border border-rule bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- Storage image of unknown size; shown as uploaded */}
        <img src={file.url} alt={file.title} loading="lazy" className="h-auto w-full" />
      </a>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
        <span>{showTitle && <span className="font-semibold text-ink">{file.title}</span>}</span>
        <a href={file.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-semibold text-forest hover:underline">
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {t.openImage}
        </a>
      </figcaption>
    </figure>
  );
}

function CodeFile({ file, lang }: { file: AppFile; lang: Locale }) {
  const t = getDictionary(lang).files;
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(file.code ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the download button still works
    }
  }

  return (
    <div className="code-ide w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-[#1d3a30] bg-[#0e1c17] text-[#d7e6de] shadow-sm">
      {/* Title bar, like an editor tab */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d3a30] bg-[#132721] px-3 py-2">
        <span className="inline-flex items-center gap-2 rounded-md bg-[#0e1c17] px-3 py-1 font-mono text-[13px]">
          <Code2 className="h-4 w-4 text-[#7fd1a8]" aria-hidden="true" />
          {file.fileName}
        </span>
        <span className="flex items-center gap-1">
          {file.code !== undefined && (
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-[#b9d4c7] hover:bg-[#1d3a30] hover:text-white"
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              <span aria-live="polite">{copied ? t.copied : t.copy}</span>
            </button>
          )}
          {file.downloadUrl && (
            <a
              href={file.downloadUrl}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2f9e6b] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#278a5d]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t.download(file.fileName ?? "")}
              {file.bytes ? ` (${formatBytes(file.bytes)})` : ""}
            </a>
          )}
        </span>
      </div>

      {file.lines ? (
        <div className="max-h-[32rem] overflow-auto" tabIndex={0} aria-label={file.fileName ?? file.title}>
          <pre className="min-w-max py-3 font-mono text-[13px] leading-[1.6]">
            <code>
              {file.lines.map((html, i) => (
                <span key={i} className="flex">
                  <span aria-hidden="true" className="sticky left-0 w-12 shrink-0 select-none bg-[#0e1c17] pr-4 text-right text-[#5d7d70]">
                    {i + 1}
                  </span>
                  <span className="pr-6" dangerouslySetInnerHTML={{ __html: html || " " }} />
                  {"\n"}
                </span>
              ))}
            </code>
          </pre>
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-[#b9d4c7]">{t.codeUnavailable}</p>
      )}
      <p className="border-t border-[#1d3a30] px-4 py-2 text-xs text-[#7f9c90]">
        {file.lines ? t.lines(file.lines.length) : ""}
      </p>
    </div>
  );
}

function WokwiFile({ file, lang }: { file: AppFile; lang: Locale }) {
  const t = getDictionary(lang).files;
  const open = (
    <a
      href={wokwiProjectUrl(file.url)}
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2"
    >
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
      {t.openWokwi}
    </a>
  );
  // Wokwi project pages can be shown in an iframe as they are (Wokwi's own embed example does this)
  return (
    <figure>
      <iframe
        src={file.url}
        title={file.title}
        loading="lazy"
        className="h-[32rem] w-full rounded-xl border border-rule bg-white"
        allow="clipboard-read; clipboard-write"
      />
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
        <span>{t.wokwiNote}</span>
        {open}
      </figcaption>
    </figure>
  );
}

function ToolFile({ file, lang }: { file: AppFile; lang: Locale }) {
  const t = getDictionary(lang).files;
  const src = toolUrlFor(file.url, lang);
  // Our own page from public/tools/ (same site), so it may keep its list in localStorage and print itself
  return (
    <figure>
      <iframe src={src} title={file.title} loading="lazy" className="h-[40rem] w-full rounded-xl border border-rule bg-white" />
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
        <span>{t.toolNote}</span>
        <span className="flex flex-wrap gap-2">
          <a
            href={src}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            {t.openTool}
          </a>
          <a
            href={file.downloadUrl ?? file.url}
            download={file.fileName ?? undefined}
            className="inline-flex items-center gap-2 rounded-full border border-rule px-4 py-2 text-sm font-semibold text-forest hover:bg-mint"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.downloadTool}
          </a>
        </span>
      </figcaption>
    </figure>
  );
}
