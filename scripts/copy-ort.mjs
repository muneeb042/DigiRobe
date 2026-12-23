// Copies the ONNX runtime files the browser needs into /public, so background
// removal runs from this site and never loads code from a third-party CDN.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
const from = new URL("../node_modules/onnxruntime-web/dist/", import.meta.url);
const to = new URL("../public/ort/", import.meta.url);
if (existsSync(from)) {
  mkdirSync(to, { recursive: true });
  for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm", "ort.wasm.min.mjs"])
    copyFileSync(new URL(f, from), new URL(f, to));
}
