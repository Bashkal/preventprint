import { Download, Smartphone } from "lucide-react";
import { formatBytes } from "@/lib/models/format";
import type { SectionModel } from "@/lib/models/shared";
import { ModelViewer } from "./ModelViewer";

/** 3D models inside a blueprint section on the public page. */
export function SectionModels({ models }: { models: SectionModel[] }) {
  if (models.length === 0) return null;
  return (
    <div className="mt-6 space-y-6">
      {models.map((m) => (
        <figure key={m.id}>
          <ModelViewer src={m.glbUrl} alt={`3D model: ${m.title}`} className="h-80 sm:h-96" />
          <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span>
              <span className="font-semibold">{m.title}</span>
              <span className="ml-2 inline-flex items-center gap-1 text-sm text-ink-soft">
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                Drag to turn, pinch or scroll to zoom
              </span>
            </span>
            {m.stlUrl && (
              <a
                href={m.stlUrl}
                className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-2"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download STL for printing{m.stlBytes ? ` (${formatBytes(m.stlBytes)})` : ""}
              </a>
            )}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
