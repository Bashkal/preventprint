// Browser-only: converts an STL file to a GLB for the 3D viewer. Import only from client components.

import { Box3, Mesh, MeshStandardMaterial, Scene, Vector3 } from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Unit = "mm" | "cm" | "m" | "in";

export const UNITS: { id: Unit; label: string; toMeters: number }[] = [
  { id: "mm", label: "Millimetres", toMeters: 0.001 },
  { id: "cm", label: "Centimetres", toMeters: 0.01 },
  { id: "m", label: "Metres", toMeters: 1 },
  { id: "in", label: "Inches", toMeters: 0.0254 },
];

export const MAX_STL_BYTES = 50 * 1024 * 1024; // Supabase free plan: 50 MB per file

export type Converted = {
  glb: Blob;
  triangles: number;
  /** Size of the model in metres: width (x), height (y), depth (z) */
  size: { x: number; y: number; z: number };
};

/**
 * STL (Z-up, any unit) -> GLB (Y-up, metres), standing on the floor and centred.
 * Vertices that share position and normal are merged, which keeps the GLB small.
 */
export async function stlToGlb(file: File, unit: Unit): Promise<Converted> {
  if (!/\.stl$/i.test(file.name)) throw new Error("Choose an .stl file.");
  if (file.size > MAX_STL_BYTES) throw new Error("The file is larger than 50 MB. Simplify the model or export fewer parts.");

  let geometry;
  try {
    geometry = new STLLoader().parse(await file.arrayBuffer());
  } catch {
    throw new Error("This file could not be read as STL. Export it again from SketchUp (File > Export > 3D Model > STL).");
  }
  const triangles = geometry.attributes.position.count / 3;
  if (!Number.isFinite(triangles) || triangles < 1) throw new Error("The STL file has no geometry.");

  const scale = UNITS.find((u) => u.id === unit)?.toMeters ?? 0.001;
  geometry.rotateX(-Math.PI / 2); // CAD and SketchUp use Z for up; glTF uses Y
  geometry.scale(scale, scale, scale);

  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new Box3();
  const center = box.getCenter(new Vector3());
  geometry.translate(-center.x, -box.min.y, -center.z); // centred, standing on y = 0

  // Many exporters write zero or wrong normals; recompute flat face normals (geometry is still non-indexed)
  geometry.computeVertexNormals();
  const merged = mergeVertices(geometry, 1e-6);
  merged.computeBoundingBox();
  const size = merged.boundingBox!.getSize(new Vector3());

  const hasColors = Boolean((geometry as unknown as { hasColors?: boolean }).hasColors);
  const material = new MeshStandardMaterial({
    color: hasColors ? 0xffffff : 0x9fb0a8,
    vertexColors: hasColors,
    roughness: 0.55,
    metalness: 0,
  });
  const scene = new Scene();
  const mesh = new Mesh(merged, material);
  mesh.name = file.name.replace(/\.stl$/i, "");
  scene.add(mesh);

  const result = await new GLTFExporter().parseAsync(scene, { binary: true });
  if (!(result instanceof ArrayBuffer)) throw new Error("Conversion failed.");

  geometry.dispose();
  merged.dispose();
  material.dispose();

  return { glb: new Blob([result], { type: "model/gltf-binary" }), triangles, size: { x: size.x, y: size.y, z: size.z } };
}

/**
 * A GLB exported from SketchUp (File > Export > 3D Model > GLTF Binary) keeps its colours and textures,
 * so it is uploaded unchanged. It is only opened here to check that it is valid and to measure it.
 * glTF is always in metres with Y up, so no unit choice is needed.
 */
export async function inspectGlb(file: File): Promise<Converted> {
  if (!/\.glb$/i.test(file.name)) throw new Error("Choose a .glb file.");
  if (file.size > MAX_STL_BYTES) throw new Error("The file is larger than 50 MB. Simplify the model or reduce texture sizes.");

  const buffer = await file.arrayBuffer();
  const magic = new TextDecoder().decode(new Uint8Array(buffer, 0, 4));
  if (magic !== "glTF") {
    throw new Error('This is not a GLB file. In SketchUp choose File > Export > 3D Model > "GLTF Binary File (*.glb)".');
  }
  let gltf;
  try {
    gltf = await new GLTFLoader().parseAsync(buffer, "");
  } catch {
    throw new Error("The GLB file could not be opened. Export it again from SketchUp.");
  }

  let triangles = 0;
  gltf.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && mesh.geometry) {
      const g = mesh.geometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  if (triangles < 1) throw new Error("The GLB file has no geometry.");

  const size = new Box3().setFromObject(gltf.scene).getSize(new Vector3());
  return { glb: new Blob([buffer], { type: "model/gltf-binary" }), triangles: Math.round(triangles), size: { x: size.x, y: size.y, z: size.z } };
}

export { formatBytes, formatSize } from "./format";
