"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Download, Eye, EyeOff, Trash2, Upload } from "lucide-react";
import type { SectionType } from "@/lib/blueprints";
import { MODELS_BUCKET, keepsSourceStl, storageName, type SectionModel } from "@/lib/models/shared";
import { formatBytes, formatSize, inspectGlb, stlToGlb, UNITS, type Converted, type Unit } from "@/lib/models/convert";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { deleteModel, registerModel } from "@/app/team/models/actions";
import { ModelViewer } from "../ModelViewer";

type Props = {
  blueprintId: string;
  slug: string;
  sectionType: SectionType;
  models: SectionModel[];
  canEdit: boolean;
};

export function ModelUploader({ blueprintId, slug, sectionType, models, canEdit }: Props) {
  const router = useRouter();
  const keepStl = keepsSourceStl(sectionType);
  // Room models may come as GLB with colours; printed parts need STL
  const acceptsGlb = !keepStl;
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [unit, setUnit] = useState<Unit>("mm");
  const [title, setTitle] = useState("");
  const [converted, setConverted] = useState<(Converted & { url: string }) | null>(null);
  const [busy, setBusy] = useState<"" | "converting" | "uploading">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isGlb = Boolean(file && /\.glb$/i.test(file.name));

  // Convert whenever the file or the unit changes
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let url = "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows progress for the async conversion below
    setBusy("converting");
    setError("");
    const isGlb = /\.glb$/i.test(file.name);
    const run =
      isGlb && keepStl
        ? Promise.reject(new Error("Printed parts need an STL file, so it can be downloaded for 3D printing."))
        : isGlb
          ? inspectGlb(file)
          : stlToGlb(file, unit);
    run
      .then((c) => {
        if (cancelled) return;
        url = URL.createObjectURL(c.glb);
        setConverted({ ...c, url });
      })
      .catch((e: Error) => !cancelled && (setConverted(null), setError(e.message)))
      .finally(() => !cancelled && setBusy(""));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, unit, keepStl]);

  function reset() {
    setFile(null);
    setConverted(null);
    setTitle("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function upload() {
    if (!file || !converted) return;
    if (!title.trim()) {
      setError("Give the model a name.");
      return;
    }
    setBusy("uploading");
    setError("");
    const supabase = createBrowserSupabase();
    const base = `${blueprintId}/${sectionType}/${storageName(title)}`;
    const glbPath = `${base}.glb`;
    const stlPath = keepStl && !isGlb ? `${base}.stl` : null;

    const uploaded: string[] = [];
    try {
      const g = await supabase.storage
        .from(MODELS_BUCKET)
        .upload(glbPath, converted.glb, { contentType: "model/gltf-binary", upsert: false });
      if (g.error) throw g.error;
      uploaded.push(glbPath);
      if (stlPath) {
        const s = await supabase.storage.from(MODELS_BUCKET).upload(stlPath, file, { contentType: "model/stl", upsert: false });
        if (s.error) throw s.error;
        uploaded.push(stlPath);
      }
      const result = await registerModel({
        blueprintId,
        slug,
        sectionType,
        title: title.trim(),
        displayPath: glbPath,
        displayBytes: converted.glb.size,
        sourcePath: stlPath,
        sourceBytes: stlPath ? file.size : null,
      });
      if (!result.ok) throw new Error(result.error);
      reset();
      setNotice("Model added. It is now on the public page.");
      router.refresh();
    } catch (e) {
      if (uploaded.length) await supabase.storage.from(MODELS_BUCKET).remove(uploaded);
      const msg = (e as Error).message ?? "Upload failed.";
      setError(
        /row-level security|unauthorized|403/i.test(msg)
          ? "You can only add models to your own sections."
          : /exceeded|too large|413/i.test(msg)
            ? "The file is too large for storage (50 MB limit)."
            : `Upload failed: ${msg}`,
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-6 border-t border-rule pt-6">
      <h3 className="flex items-center gap-2 font-semibold">
        <Box className="h-5 w-5 text-leaf" aria-hidden="true" />
        3D models
      </h3>
      <p className="mt-1 max-w-[65ch] text-sm text-ink-soft">
        {keepStl
          ? "Shown in 3D on the public page; the original STL can be downloaded for printing."
          : "Shown in 3D on the public page so readers see how it sits in the room. Not downloadable."}
      </p>

      {models.length > 0 && (
        <ul className="mt-4 space-y-3">
          {models.map((m) => (
            <ModelRow key={m.id} model={m} slug={slug} canEdit={canEdit} onRemoved={() => router.refresh()} />
          ))}
        </ul>
      )}
      {models.length === 0 && !canEdit && <p className="mt-3 text-sm text-ink-soft">No models yet.</p>}

      {canEdit && (
        <div className="mt-5 rounded-xl border border-dashed border-rule bg-bg p-5">
          <p className="font-semibold">Add a model</p>
          <p className="mt-1 text-sm text-ink-soft">
            {acceptsGlb ? (
              <>
                For colours and textures, export from SketchUp: File &gt; Export &gt; 3D Model &gt; GLTF Binary File
                (*.glb). STL also works, but it is shown in one plain colour.
              </>
            ) : (
              <>In SketchUp: File &gt; Export &gt; 3D Model &gt; STL. It is converted for the web in your browser.</>
            )}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_11rem]">
            <div>
              <label htmlFor={`${sectionType}-stl`} className="block text-sm font-semibold">
                {acceptsGlb ? "GLB or STL file" : "STL file"}
              </label>
              <input
                ref={inputRef}
                id={`${sectionType}-stl`}
                type="file"
                accept={acceptsGlb ? ".glb,.stl,model/gltf-binary,model/stl" : ".stl,model/stl"}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setFile(f);
                  setNotice("");
                  if (f && !title) setTitle(f.name.replace(/\.(stl|glb)$/i, "").replace(/[_-]+/g, " "));
                }}
                className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-forest file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-forest-2"
              />
            </div>
            <div className={isGlb ? "hidden" : ""}>
              <label htmlFor={`${sectionType}-unit`} className="block text-sm font-semibold">
                Units in the file
              </label>
              <select
                id={`${sectionType}-unit`}
                value={unit}
                onChange={(e) => setUnit(e.target.value as Unit)}
                className="input mt-1.5"
              >
                {UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {busy === "converting" && <p className="mt-4 text-sm text-ink-soft">{isGlb ? "Opening…" : "Converting…"}</p>}

          {converted && (
            <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_16rem]">
              <ModelViewer src={converted.url} alt={title || "Model preview"} className="h-72" />
              <div className="space-y-3 text-sm">
                <div>
                  <p className="font-semibold">Check the size</p>
                  <p className="mt-0.5 text-ink-soft">{formatSize(converted.size)}</p>
                  {Math.max(converted.size.x, converted.size.y, converted.size.z) > 50 ||
                  Math.max(converted.size.x, converted.size.y, converted.size.z) < 0.005 ? (
                    <p className="mt-1 font-medium text-[#b4432f]">
                      This looks {Math.max(converted.size.x, converted.size.y, converted.size.z) > 50 ? "very large" : "very small"}.
                      Are the units right?
                    </p>
                  ) : (
                    <p className="mt-1 text-ink-soft">
                      {isGlb ? "Wrong size? Check the model units in SketchUp." : "Wrong size? Change the units above."}
                    </p>
                  )}
                </div>
                <p className="text-ink-soft">
                  {converted.triangles.toLocaleString("en-US")} triangles · web file {formatBytes(converted.glb.size)}
                  {keepStl && file ? ` · STL ${formatBytes(file.size)}` : ""}
                </p>
                <div>
                  <label htmlFor={`${sectionType}-title`} className="block font-semibold">
                    Name
                  </label>
                  <input
                    id={`${sectionType}-title`}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Sensor enclosure, lid"
                    className="input mt-1.5"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={upload}
                    disabled={busy !== ""}
                    className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 font-semibold text-white hover:bg-forest-2 disabled:opacity-60"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    {busy === "uploading" ? "Uploading…" : "Upload model"}
                  </button>
                  <button type="button" onClick={reset} className="rounded-full px-4 py-2.5 font-semibold text-ink-soft hover:bg-mint">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-[#b4432f]">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="mt-4 text-sm font-medium text-leaf">
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ModelRow({
  model,
  slug,
  canEdit,
  onRemoved,
}: {
  model: SectionModel;
  slug: string;
  canEdit: boolean;
  onRemoved: () => void;
}) {
  const [show, setShow] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setRemoving(true);
    const r = await deleteModel(model.id, slug);
    setRemoving(false);
    if (r.ok) onRemoved();
    else setError(r.error);
  }

  return (
    <li className="rounded-xl border border-rule bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{model.title}</p>
          <p className="text-sm text-ink-soft">
            {model.glbBytes ? `Web ${formatBytes(model.glbBytes)}` : ""}
            {model.stlBytes ? ` · STL ${formatBytes(model.stlBytes)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => setShow((s) => !s)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-forest hover:bg-mint">
            {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            {show ? "Hide" : "View"}
          </button>
          {model.stlUrl && (
            <a href={model.stlUrl} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-forest hover:bg-mint">
              <Download className="h-4 w-4" aria-hidden="true" />
              STL
            </a>
          )}
          {canEdit &&
            (confirming ? (
              <>
                <button type="button" onClick={remove} disabled={removing} className="rounded-full bg-[#b4432f] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
                  {removing ? "Removing…" : "Remove for good"}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-mint">
                  Keep
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-mint hover:text-[#b4432f]">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </button>
            ))}
        </div>
      </div>
      {error && <p className="mt-2 text-sm font-medium text-[#b4432f]">{error}</p>}
      {show && <ModelViewer src={model.glbUrl} alt={model.title} className="mt-3 h-72" />}
    </li>
  );
}
