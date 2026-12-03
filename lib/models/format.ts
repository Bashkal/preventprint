// Display helpers for 3D models. No three.js here, so server components can use them.

/** "12 × 8 × 4.5 cm" in the most readable unit for the size. */
export function formatSize(size: { x: number; y: number; z: number }, order = "(width × depth × height)") {
  const max = Math.max(size.x, size.y, size.z);
  const [factor, unit] = max >= 2 ? [1, "m"] : max >= 0.1 ? [100, "cm"] : [1000, "mm"];
  const n = (v: number) => {
    const x = v * factor;
    return x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1).replace(/\.0$/, "") : x.toFixed(2).replace(/\.?0+$/, "");
  };
  return `${n(size.x)} × ${n(size.z)} × ${n(size.y)} ${unit} ${order}`;
}

export function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
