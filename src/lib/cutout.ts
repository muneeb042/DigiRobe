/**
 * Background removal in the browser. A small neural network (U²-Net) finds the
 * garment; where the backdrop is an even colour, a flood fill from the edges
 * gives a crisper outline and the network checks it. Photos never leave the
 * device for this step.
 */
export type Cutout = { blob: Blob; method: "service" | "model" | "backdrop" | "already" | "none" };
const SIDE = 1200, NET = 320;

export async function loadPhoto(file: Blob): Promise<HTMLCanvasElement> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error(/heic|heif/i.test(file.type + ((file as File).name ?? "")) ? "This browser cannot open HEIC photos. Export it as JPG first, or upload from Safari." : "That file could not be opened as a photo. JPG, PNG and WebP work best."); }
  const k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}
export const toBlob = (c: HTMLCanvasElement, type: string, q = 0.9) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("The photo could not be prepared."))), type, q));

type Ort = { env: { wasm: { wasmPaths: string; numThreads: number } }; InferenceSession: { create(url: string, o: object): Promise<Session> }; Tensor: new (t: string, d: Float32Array, s: number[]) => object };
type Session = { inputNames: string[]; outputNames: string[]; run(f: Record<string, object>): Promise<Record<string, { data: Float32Array }>> };
let net: Promise<{ ort: Ort; session: Session }> | undefined;
function loadNet() {
  return (net ??= (async () => {
    const url = "/ort/ort.wasm.min.mjs";
    const ort = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as Ort;
    ort.env.wasm.wasmPaths = "/ort/";
    ort.env.wasm.numThreads = 1;
    return { ort, session: await ort.InferenceSession.create("/models/u2netp.onnx", { executionProviders: ["wasm"] }) };
  })().catch((e) => { net = undefined; throw e; }));
}
async function netMask(src: HTMLCanvasElement): Promise<Float32Array> {
  const { ort, session } = await loadNet();
  const c = document.createElement("canvas");
  c.width = c.height = NET;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, NET, NET);
  const { data } = g.getImageData(0, 0, NET, NET);
  const n = NET * NET, x = new Float32Array(3 * n), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  let top = 1;
  for (let i = 0; i < data.length; i += 4) top = Math.max(top, data[i], data[i + 1], data[i + 2]);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) x[k * n + i] = (data[i * 4 + k] / top - mean[k]) / std[k];
  const out = (await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, NET, NET]) }))[session.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return Float32Array.from(out, (v) => (v - lo) / (hi - lo || 1));
}
const sample = (m: Float32Array, u: number, v: number) => {
  const x = Math.min(NET - 1.001, Math.max(0, u * NET - 0.5)), y = Math.min(NET - 1.001, Math.max(0, v * NET - 0.5)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
  return (m[j * NET + i] * (1 - a) + m[j * NET + i + 1] * a) * (1 - b) + (m[(j + 1) * NET + i] * (1 - a) + m[(j + 1) * NET + i + 1] * a) * b;
};

/** Fills inwards from the frame through pixels that look like the backdrop. Null when the backdrop is busy. */
export function backdropMask(px: Uint8ClampedArray, w: number, h: number): Uint8Array | null {
  const edge: number[] = [];
  for (let x = 0; x < w; x += 2) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y += 2) edge.push(y * w, y * w + w - 1);
  const med = [0, 1, 2].map((k) => { const v = edge.map((i) => px[i * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const off = (i: number, r: number[]) => Math.abs(px[i * 4] - r[0]) + Math.abs(px[i * 4 + 1] - r[1]) + Math.abs(px[i * 4 + 2] - r[2]);
  const spread = edge.map((i) => off(i, med)).sort((a, b) => a - b);
  if (spread[Math.floor(spread.length * 0.85)] > 60) return null;
  const limit = Math.max(30, spread[Math.floor(spread.length * 0.85)] * 1.5);
  const bg = new Uint8Array(w * h), stack: number[] = [];
  for (const i of edge) if (off(i, med) < limit) { bg[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop()!, x = i % w, here = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !bg[j] && off(j, med) < limit && off(j, here) < 26) { bg[j] = 1; stack.push(j); }
  }
  return bg.map((v) => 1 - v);
}
const smooth = (v: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Keeps the parts that matter: drops specks smaller than 2% of the largest piece. */
function dropSpecks(a: Float32Array, w: number, h: number) {
  const seen = new Int32Array(w * h), sizes = [0];
  for (let s = 0; s < a.length; s++) {
    if (seen[s] || a[s] < 0.5) continue;
    const id = sizes.length, stack = [s]; let n = 0; seen[s] = id;
    while (stack.length) { const i = stack.pop()!, x = i % w; n++; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < a.length && !seen[j] && a[j] >= 0.5) { seen[j] = id; stack.push(j); } }
    sizes.push(n);
  }
  const min = Math.max(...sizes) * 0.02;
  // Soft pixels only count as an edge when they sit within a few pixels of a kept part.
  let near = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) if (seen[i] && sizes[seen[i]] >= min) near[i] = 1;
  for (let r = 0; r < 4; r++) { const next = near.slice(); for (let i = 0; i < near.length; i++) if (near[i]) { const x = i % w; if (x > 0) next[i - 1] = 1; if (x < w - 1) next[i + 1] = 1; if (i >= w) next[i - w] = 1; if (i + w < near.length) next[i + w] = 1; } near = next; }
  for (let i = 0; i < a.length; i++) if (!near[i]) a[i] = 0;
}

export async function cutOut(src: HTMLCanvasElement): Promise<Cutout> {
  const { width: w, height: h } = src;
  const img = src.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h), px = img.data;
  let clear = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] < 16) clear++;
  if (clear > w * h * 0.05) return { blob: await toBlob(src, "image/png"), method: "already" };

  const flood = backdropMask(px, w, h);
  let model: Float32Array | null = null;
  try { model = await netMask(src); } catch (e) { console.warn("The background model did not load", e); }
  const share = (f: (i: number) => boolean) => { let n = 0; for (let i = 0; i < w * h; i += 7) if (f(i)) n++; return (n * 7) / (w * h); };
  const at = (i: number) => sample(model!, ((i % w) + 0.5) / w, (Math.floor(i / w) + 0.5) / h);
  let method: Cutout["method"] = "none";
  const alpha = new Float32Array(w * h);
  const floodShare = flood ? share((i) => flood[i] === 1) : 0;
  const floodOk = flood && floodShare > 0.03 && floodShare < 0.93;
  const agree = floodOk && model ? share((i) => flood[i] === 1 && at(i) > 0.5) / Math.max(0.001, share((i) => flood[i] === 1 || at(i) > 0.5)) : 0;
  if (floodOk && (!model || agree > 0.72)) {
    method = "backdrop";
    // A small blur of the hard mask softens the outline by about a pixel.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += flood[Y * w + X]; n++; } } alpha[y * w + x] = smooth(s / n, 0.35, 0.95); }
  } else if (model) {
    const share2 = share((i) => at(i) > 0.5);
    if (share2 > 0.02 && share2 < 0.97) { method = "model"; for (let i = 0; i < alpha.length; i++) alpha[i] = smooth(at(i), 0.32, 0.68); }
  }
  if (method === "none") return { blob: await toBlob(src, "image/jpeg"), method };
  dropSpecks(alpha, w, h);
  for (let i = 0; i < alpha.length; i++) px[i * 4 + 3] = Math.round(alpha[i] * 255);
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  out.getContext("2d")!.putImageData(img, 0, 0);
  return { blob: await toBlob(out, "image/webp", 0.92), method };
}

/** Finds a garment type in a file name such as "blue-denim-jacket.jpg". */
export function hintFromName(name: string, subtypes: string[]) {
  const text = " " + name.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z]+/g, " ") + " ";
  const extra: Record<string, string> = { tee: "T-shirt", tshirt: "T-shirt", coat: "Overcoat", trainers: "Sneakers", pants: "Trousers", jumper: "Sweater", bag: "Tote", hoodie: "Hoodie", jean: "Jeans", shoe: "Sneakers", shoes: "Sneakers" };
  const hit = [...subtypes].sort((a, b) => b.length - a.length).find((s) => text.includes(` ${s.toLowerCase().replace("-", " ")} `) || text.includes(` ${s.toLowerCase().replace(/s$/, "")} `));
  return hit ?? Object.entries(extra).find(([k]) => text.includes(` ${k} `))?.[1];
}
