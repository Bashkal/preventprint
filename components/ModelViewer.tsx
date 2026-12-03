"use client";

import { useEffect, useState } from "react";

/**
 * 3D viewer for a GLB file: drag to rotate, scroll or pinch to zoom, "View in your space" on phones.
 * Uses Google's <model-viewer> web component, loaded only in the browser.
 */
export function ModelViewer({
  src,
  alt,
  className = "",
  loadingText = "Loading 3D model…",
}: {
  src: string;
  alt: string;
  className?: string;
  loadingText?: string;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    import("@google/model-viewer").then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className={`relative overflow-hidden rounded-xl bg-gradient-to-b from-mint to-bg ${className}`}>
      {ready ? (
        <model-viewer
          src={src}
          alt={alt}
          camera-controls=""
          touch-action="pan-y"
          shadow-intensity="0.8"
          exposure="1.05"
          environment-image="neutral"
          ar=""
          ar-modes="webxr scene-viewer quick-look"
          style={{ width: "100%", height: "100%", background: "transparent" }}
        />
      ) : (
        <div className="grid h-full place-items-center text-sm text-ink-soft">{loadingText}</div>
      )}
    </div>
  );
}
