/**
 * Original garment illustrations for the demo wardrobe. Each shape is a
 * silhouette plus seams; an SVG filter adds folds, weave and edge shading, so
 * one drawing serves many fabrics and colours.
 */
export type Paint = { c: string; c2?: string; pattern?: "stripe" | "breton" | "check" | "print" | "tweed" | "cable" | "rib"; fabric?: Fabric; metal?: string; sole?: string; wide?: number; seed?: number };
export type Fabric = "jersey" | "knit" | "denim" | "wool" | "leather" | "silk" | "canvas" | "linen";
type Seg = [number, number] | [number, number, number, number, number, number];
const CX = 300;

/** Builds a closed path that mirrors itself about the centre line. Points are offsets from it. */
export function sym(start: [number, number], segs: Seg[]) {
  const p = (x: number, y: number) => `${(CX + x).toFixed(1)} ${y.toFixed(1)}`;
  let d = `M${p(...start)}`;
  const pts: { from: [number, number]; seg: Seg }[] = [];
  let cur = start;
  for (const s of segs) {
    pts.push({ from: cur, seg: s });
    d += s.length === 2 ? `L${p(s[0], s[1])}` : `C${p(s[0], s[1])} ${p(s[2], s[3])} ${p(s[4], s[5])}`;
    cur = s.length === 2 ? s : [s[4], s[5]];
  }
  for (const { from, seg } of pts.reverse()) d += seg.length === 2 ? `L${p(-from[0], from[1])}` : `C${p(-seg[2], seg[3])} ${p(-seg[0], seg[1])} ${p(-from[0], from[1])}`;
  return d + "Z";
}
const both = (fn: (s: 1 | -1) => string) => fn(1) + fn(-1);
const X = (s: number, x: number) => CX + s * x;
export function shade(hex: string, k: number) {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return "#" + n.map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, "0")).join("");
}
const dark = (c: string) => shade(c, -0.42);
const seam = (d: string, c: string, o = 0.5, w = 1.6, dash = "") => `<path d="${d}" fill="none" stroke="${dark(c)}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" ${dash && `stroke-dasharray="${dash}"`}/>`;
/** A soft fold: blurred dark line with a light one beside it. */
const fold = (d: string, o = 0.3, w = 10) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" filter="url(#soft)"/><path d="${d}" transform="translate(-9 -2)" fill="none" stroke="#fff" stroke-opacity="${o * 0.7}" stroke-width="${w * 0.7}" stroke-linecap="round" filter="url(#soft)"/>`;
const button = (x: number, y: number, c = "#eee8dc", r = 5) => `<circle cx="${x}" cy="${y + 1.2}" r="${r}" fill="#000" fill-opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="#000" stroke-opacity=".25"/><circle cx="${x - 1.2}" cy="${y}" r=".9" fill="#0008"/><circle cx="${x + 1.2}" cy="${y}" r=".9" fill="#0008"/>`;

export function patternDef(p: Paint) {
  const b = p.c2 ?? shade(p.c, 0.6);
  switch (p.pattern) {
    case "stripe": return `<pattern id="pt" width="13" height="13" patternUnits="userSpaceOnUse"><rect width="13" height="13" fill="${p.c}"/><rect width="2.6" height="13" fill="${b}"/></pattern>`;
    case "breton": return `<pattern id="pt" width="34" height="34" patternUnits="userSpaceOnUse"><rect width="34" height="34" fill="${p.c}"/><rect y="10" width="34" height="12" fill="${b}"/></pattern>`;
    case "check": return `<pattern id="pt" width="52" height="52" patternUnits="userSpaceOnUse"><rect width="52" height="52" fill="${p.c}"/><rect width="20" height="52" fill="${b}" fill-opacity=".62"/><rect width="52" height="20" fill="${b}" fill-opacity=".62"/><rect x="34" width="2.5" height="52" fill="#fff" fill-opacity=".45"/><rect y="34" width="52" height="2.5" fill="#fff" fill-opacity=".45"/></pattern>`;
    case "print": return `<pattern id="pt" width="78" height="78" patternUnits="userSpaceOnUse"><rect width="78" height="78" fill="${p.c}"/>${[[18, 20, 0], [58, 54, 40], [54, 12, 80], [14, 60, 120]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 14C-3 4-2-4 0-12" stroke="${shade(b, -0.25)}" fill="none" stroke-width="1.6"/><ellipse cx="-5" cy="-1" rx="6" ry="3" transform="rotate(35 -5 -1)" fill="${b}"/><ellipse cx="6" cy="-6" rx="6" ry="3" transform="rotate(-35 6 -6)" fill="${b}"/><circle cy="-13" r="4.2" fill="${shade(b, 0.4)}"/></g>`).join("")}</pattern>`;
    case "tweed": return `<pattern id="pt" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="${p.c}"/><path d="M0 16L8 0L16 16M0 32L8 16L16 32M0 0L8-16L16 0" stroke="${b}" stroke-width="2.6" stroke-opacity=".5" fill="none"/></pattern>`;
    case "cable": return `<pattern id="pt" width="46" height="30" patternUnits="userSpaceOnUse"><rect width="46" height="30" fill="${p.c}"/><rect x="0" width="4" height="30" fill="#000" fill-opacity=".13"/><rect x="28" width="4" height="30" fill="#000" fill-opacity=".13"/><path d="M8 0C8 15 24 15 24 30M24 0C24 6 21 9 18 12M8 30C8 24 11 21 14 18" stroke="#000" stroke-opacity=".22" stroke-width="5" fill="none"/><path d="M6 0C6 15 22 15 22 30" stroke="#fff" stroke-opacity=".28" stroke-width="3" fill="none"/><path d="M37 0V30M42 0V30" stroke="#000" stroke-opacity=".08" stroke-width="2"/></pattern>`;
    case "rib": return `<pattern id="pt" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="${p.c}"/><rect width="3" height="9" fill="#000" fill-opacity=".14"/><rect x="5" width="1.6" height="9" fill="#fff" fill-opacity=".18"/></pattern>`;
    default: return "";
  }
}
const fillOf = (p: Paint) => (p.pattern ? "url(#pt)" : p.c);
const rib = (x: number, y: number, w: number, h: number, c: string, rot = 0) => {
  let s = `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})">`;
  for (let i = 3; i < w; i += 6) s += `<path d="M${x + i} ${y}v${h}" stroke="${dark(c)}" stroke-opacity=".33" stroke-width="2"/>`;
  return s + "</g>";
};

type TopOpts = { sleeve: "short" | "long" | "none"; w: number; len: number; neck: [number, number]; flare?: number; sleeveW?: number };
function torso({ sleeve, w, len, neck: [nw, nd], flare = 0, sleeveW = 46 }: TopOpts) {
  const sh = w + 8, hem = w + flare;
  const arm: Seg[] = sleeve === "short"
    ? [[sh + 28, 150, sh + 66, 208, sh + 86, 262], [sh + 58, 280, sh + 34, 290, sh + 18, 296], [w + 8, 270, w, 262, w, 246]]
    : sleeve === "long"
      ? [[sh + 30, 156, sh + 48, 250, sh + 66, 520], [sh + 52, 528, sh + 40, 530, sh + 66 - sleeveW, 528], [sh + 6, 400, w + 6, 320, w, 252]]
      : [[w - 6, 170, w - 12, 200, w, 250]];
  return sym([0, 104 + nd], [[nw * 0.62, 104 + nd, nw, 104 + nd * 0.55, nw, 100], [nw + 24, 110, sh - 22, 120, sh, 132], ...arm, [w - 3, 340, hem - 4, len - 120, hem, len], [hem * 0.6, len + 7, hem * 0.3, len + 8, 0, len + 8]]);
}
const backNeck = (nw: number, c: string, y = 100) => `<path d="M${CX - nw} ${y}C${CX - nw * 0.5} ${y + 16} ${CX + nw * 0.5} ${y + 16} ${CX + nw} ${y}L${CX + nw - 3} ${y + 34}H${CX - nw + 3}Z" fill="${shade(c, -0.36)}"/>`;
const bodyFolds = (w: number, len: number) => both((s) => fold(`M${X(s, w - 4)} 262C${X(s, w - 34)} 300 ${X(s, w - 46)} 330 ${X(s, w - 52)} 372`, 0.2, 9) + fold(`M${X(s, w - 18)} ${len - 150}C${X(s, w - 30)} ${len - 90} ${X(s, w - 24)} ${len - 40} ${X(s, w - 34)} ${len - 6}`, 0.14, 12));
const sleeveFolds = (w: number) => both((s) => fold(`M${X(s, w + 26)} 300C${X(s, w + 44)} 316 ${X(s, w + 48)} 318 ${X(s, w + 58)} 312`, 0.24, 6) + fold(`M${X(s, w + 30)} 344C${X(s, w + 44)} 362 ${X(s, w + 54)} 362 ${X(s, w + 62)} 352`, 0.2, 6) + fold(`M${X(s, w + 34)} 420C${X(s, w + 46)} 432 ${X(s, w + 54)} 432 ${X(s, w + 66)} 424`, 0.14, 6));
const shirtCollar = (c: string, y = 98, spread = 1, stand = true) => `${stand ? `<path d="M${CX - 50} ${y + 4}C${CX - 24} ${y + 22} ${CX + 24} ${y + 22} ${CX + 50} ${y + 4}L${CX + 44} ${y - 16}C${CX + 20} ${y - 6} ${CX - 20} ${y - 6} ${CX - 44} ${y - 16}Z" fill="${shade(c, -0.24)}"/>` : ""}` +
  both((s) => `<path d="M${X(s, 47)} ${y - 18}C${X(s, 58)} ${y - 4} ${X(s, 62)} ${y + 12} ${X(s, 60)} ${y + 22}L${X(s, 30 * spread + 8)} ${y + 62}C${X(s, 18)} ${y + 48} ${X(s, 6)} ${y + 36} ${X(s, 0)} ${y + 32}C${X(s, 22)} ${y + 22} ${X(s, 40)} ${y + 4} ${X(s, 47)} ${y - 18}Z" fill="${shade(c, 0.1)}" stroke="${dark(c)}" stroke-opacity=".4"/>` + seam(`M${X(s, 56)} ${y + 20}L${X(s, 30 * spread + 9)} ${y + 55}L${X(s, 8)} ${y + 34}`, c, 0.3, 1.1, "3 2"));

const paths = {
  tee(p: Paint) {
    const w = 112 + (p.wide ?? 0), f = fillOf(p);
    return backNeck(56, p.c) + `<path d="${torso({ sleeve: "short", w, len: 590, neck: [58, 44] })}" fill="${f}"/>` +
      `<path d="M${CX - 58} 100C${CX - 54} 134 ${CX - 30} 148 ${CX} 148S${CX + 54} 134 ${CX + 58} 100" fill="none" stroke="${shade(p.c, -0.1)}" stroke-width="11"/>` + seam(`M${CX - 65} 104C${CX - 60} 140 ${CX - 33} 156 ${CX} 156S${CX + 60} 140 ${CX + 65} 104`, p.c, 0.45, 1.3) +
      both((s) => seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 170 ${X(s, w - 10)} 214 ${X(s, w)} 250`, p.c, 0.45) + seam(`M${X(s, w + 86)} 252C${X(s, w + 60)} 270 ${X(s, w + 36)} 280 ${X(s, w + 20)} 284`, p.c, 0.35, 1.2, "4 2")) + seam(`M${CX - w} 578C${CX - 50} 588 ${CX + 50} 588 ${CX + w} 578`, p.c, 0.35, 1.2, "4 2") + bodyFolds(w, 590);
  },
  polo(p: Paint) {
    const w = 114, f = fillOf(p);
    return `<path d="${torso({ sleeve: "short", w, len: 592, neck: [54, 40] })}" fill="${f}"/><path d="M${CX - 14} 128H${CX + 14}V236H${CX - 14}Z" fill="${shade(p.c, -0.06)}" stroke="${dark(p.c)}" stroke-opacity=".4"/>` + button(CX, 158, shade(p.c, 0.5), 4) + button(CX, 188, shade(p.c, 0.5), 4) + button(CX, 218, shade(p.c, 0.5), 4) + shirtCollar(shade(p.c, -0.05)) +
      both((s) => seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 170 ${X(s, w - 10)} 214 ${X(s, w)} 250`, p.c, 0.45) + `<path d="M${X(s, w + 95)} 262L${X(s, w + 27)} 297L${X(s, w + 21)} 283L${X(s, w + 88)} 247Z" fill="${shade(p.c, -0.12)}"/>`) + bodyFolds(w, 592);
  },
  shirt(p: Paint) {
    const w = 116, f = fillOf(p);
    let b = ""; for (let y = 172; y < 590; y += 58) b += button(CX, y, "#f2ede2", 4.4);
    return `<path d="${torso({ sleeve: "long", w, len: 604, neck: [50, 36] })}" fill="${f}"/>` + sleeveFolds(w) + bodyFolds(w, 604) +
      `<path d="M${CX - 13} 132H${CX + 13}V611H${CX - 13}Z" fill="${f}" stroke="${dark(p.c)}" stroke-opacity=".34"/>` + b + shirtCollar(p.c) +
      `<path d="M${CX + 36} 236H${CX + 88}V284L${CX + 62} 298L${CX + 36} 284Z" fill="${f}" stroke="${dark(p.c)}" stroke-opacity=".4"/>` +
      both((s) => seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 174 ${X(s, w - 10)} 216 ${X(s, w)} 252`, p.c, 0.5) + `<path d="M${X(s, w + 74)} 484L${X(s, w + 76)} 526C${X(s, w + 60)} 536 ${X(s, w + 40)} 536 ${X(s, w + 26)} 530L${X(s, w + 25)} 488C${X(s, w + 42)} 493 ${X(s, w + 60)} 491 ${X(s, w + 74)} 484Z" fill="${shade(p.c, 0.05)}" stroke="${dark(p.c)}" stroke-opacity=".4"/>`);
  },
  blouse(p: Paint) {
    const w = 112, f = fillOf(p);
    return backNeck(52, p.c) + `<path d="${torso({ sleeve: "long", w, len: 570, neck: [52, 96], flare: 12, sleeveW: 62 })}" fill="${f}"/>` + both((s) => fold(`M${X(s, 46)} 130C${X(s, 40)} 230 ${X(s, 60)} 360 ${X(s, 50)} 560`, 0.2, 12) + fold(`M${X(s, 88)} 170C${X(s, 80)} 280 ${X(s, 96)} 420 ${X(s, 92)} 560`, 0.16, 12) + seam(`M${X(s, 52)} 100C${X(s, 50)} 150 ${X(s, 30)} 186 ${X(s, 0)} 200`, p.c, 0.5, 2) + `<path d="M${X(s, w + 76)} 500L${X(s, w + 76)} 528C${X(s, w + 56)} 536 ${X(s, w + 34)} 536 ${X(s, w + 8)} 530L${X(s, w + 12)} 504Z" fill="${shade(p.c, -0.08)}"/>`) + sleeveFolds(w) +
      `<path d="M${CX} 198C${CX - 26} 250 ${CX - 34} 300 ${CX - 30} 372L${CX - 8} 366C${CX - 10} 300 ${CX - 4} 250 ${CX + 2} 200Z" fill="${shade(p.c, 0.08)}" stroke="${dark(p.c)}" stroke-opacity=".3"/><path d="M${CX} 198C${CX + 24} 240 ${CX + 32} 286 ${CX + 34} 346L${CX + 12} 350C${CX + 10} 290 ${CX + 6} 240 ${CX - 2} 200Z" fill="${shade(p.c, 0.04)}" stroke="${dark(p.c)}" stroke-opacity=".3"/><ellipse cx="${CX}" cy="203" rx="13" ry="11" fill="${shade(p.c, -0.06)}"/>`;
  },
  knit(p: Paint & { neck?: "crew" | "roll" | "cardigan" | "hood" }) {
    const w = 120, f = fillOf(p), neck = p.neck ?? "crew";
    const cardigan = neck === "cardigan";
    let o = (neck === "crew" || cardigan ? backNeck(54, p.c) : "") + (neck === "hood" ? `<path d="${sym([0, 40], [[70, 40, 92, 76, 84, 150], [40, 176], [0, 184]])}" fill="${shade(p.c, -0.1)}"/><path d="${sym([0, 64], [[44, 66, 56, 100, 46, 140], [20, 168, 8, 174, 0, 176]])}" fill="${shade(p.c, -0.45)}"/>` : "");
    o += `<path d="${torso({ sleeve: "long", w, len: 574, neck: cardigan ? [50, 190] : neck === "hood" ? [54, 70] : [56, 34], sleeveW: 50 })}" fill="${f}"/>` + sleeveFolds(w) + bodyFolds(w, 574);
    const band = shade(p.c, -0.05);
    o += `<path d="M${CX - w} 548C${CX - 40} 556 ${CX + 40} 556 ${CX + w} 548V575C${CX + 40} 584 ${CX - 40} 584 ${CX - w} 575Z" fill="${band}"/>` + rib(CX - w + 2, 552, w * 2 - 4, 25, p.c) +
      both((s) => seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 174 ${X(s, w - 10)} 216 ${X(s, w)} 252`, p.c, 0.45, 2) + `<path d="M${X(s, w + 72)} 488L${X(s, w + 75)} 522C${X(s, w + 58)} 532 ${X(s, w + 40)} 532 ${X(s, w + 24)} 528L${X(s, w + 22)} 492Z" fill="${band}"/>` + rib(s > 0 ? X(1, w + 25) : X(-1, w + 73), 494, 48, 34, p.c));
    if (neck === "crew") o += `<path d="M${CX - 56} 99C${CX - 52} 126 ${CX - 28} 138 ${CX} 138S${CX + 52} 126 ${CX + 56} 99" fill="none" stroke="${band}" stroke-width="17"/><path d="M${CX - 56} 99C${CX - 52} 126 ${CX - 28} 138 ${CX} 138S${CX + 52} 126 ${CX + 56} 99" fill="none" stroke="${dark(p.c)}" stroke-opacity=".28" stroke-width="16" stroke-dasharray="2 4"/>`;
    if (neck === "roll") o += `<path d="${sym([0, 58], [[34, 58, 50, 60, 52, 66], [56, 88, 58, 100, 62, 116], [40, 136, 16, 140, 0, 140]])}" fill="${shade(p.c, 0.04)}" stroke="${dark(p.c)}" stroke-opacity=".3"/>` + rib(CX - 52, 62, 104, 72, p.c) + fold(`M${CX - 52} 100C${CX - 20} 114 ${CX + 20} 114 ${CX + 52} 100`, 0.3, 6);
    if (cardigan) o += both((s) => `<path d="M${X(s, 50)} 98C${X(s, 48)} 180 ${X(s, 22)} 250 ${X(s, 0)} 292L${X(s, 0)} 578L${X(s, 15)} 578L${X(s, 15)} 300C${X(s, 40)} 256 ${X(s, 66)} 186 ${X(s, 66)} 104Z" fill="${band}" stroke="${dark(p.c)}" stroke-opacity=".34"/>`) + [322, 376, 430, 484, 538].map((y) => button(CX, y, p.metal ?? "#5a4030", 6.5)).join("");
    if (neck === "hood") o += both((s) => `<path d="M${X(s, 14)} 172C${X(s, 18)} 220 ${X(s, 14)} 250 ${X(s, 17)} 286" stroke="${shade(p.c, 0.5)}" stroke-width="5" fill="none" stroke-linecap="round"/>` + `<path d="M${X(s, 84)} 146C${X(s, 60)} 176 ${X(s, 30)} 186 ${X(s, 0)} 188L${X(s, 0)} 172C${X(s, 30)} 160 ${X(s, 50)} 130 ${X(s, 54)} 104Z" fill="${shade(p.c, 0.05)}" stroke="${dark(p.c)}" stroke-opacity=".34"/>`) + `<path d="${sym([0, 400], [[52, 400], [84, 470], [84, 540], [0, 540]])}" fill="${f}" stroke="${dark(p.c)}" stroke-opacity=".5" stroke-width="2"/>`;
    return o;
  },
  blazer(p: Paint & { style?: "blazer" | "overcoat" | "trench"; under?: string }) {
    const style = p.style ?? "blazer", long = style !== "blazer", w = long ? 124 : 118, len = long ? 668 : 566, f = fillOf(p), lap = style === "blazer" ? 330 : 300;
    const lapel = shade(p.c, 0.05);
    let o = `<path d="M${CX - 50} 92C${CX - 20} 104 ${CX + 20} 104 ${CX + 50} 92L${CX + 44} 200L${CX} ${lap}L${CX - 44} 200Z" fill="${shade(p.c, -0.5)}"/><path d="M${CX - 46} 96C${CX - 20} 112 ${CX + 20} 112 ${CX + 46} 96L${CX + 40} 128H${CX - 40}Z" fill="${p.under ?? shade(p.c, -0.25)}"/>`;
    // Two fronts, the left one lapping over the right.
    const front = (s: 1 | -1) => {
      const lapOver = s < 0 ? 16 : 0;
      return `<path d="M${X(s, 50)} 96C${X(s, 76)} 108 ${X(s, w - 14)} 118 ${X(s, w + 8)} 132C${X(s, w + 38)} 156 ${X(s, w + 56)} 250 ${X(s, w + 72)} 522C${X(s, w + 56)} 532 ${X(s, w + 40)} 534 ${X(s, w + 20)} 530C${X(s, w + 14)} 400 ${X(s, w + 6)} 320 ${X(s, w)} 256C${X(s, w - 12)} 330 ${X(s, w - 6)} 420 ${X(s, w + (long ? 14 : 4))} ${len}C${X(s, w * 0.6)} ${len + 9} ${X(s, 50)} ${len + 9} ${long ? `${X(s, -lapOver)} ${len + 8}` : `${X(s, 26)} ${len + 6}C${X(s, 6)} ${len - 14} ${X(s, -lapOver)} ${len - 70} ${X(s, -lapOver)} ${len - 130}`}L${X(s, -lapOver)} ${lap}C${X(s, 20)} 260 ${X(s, 44)} 180 ${X(s, 50)} 96Z" fill="${f}" stroke="${dark(p.c)}" stroke-opacity=".45"/>`;
    };
    o += front(1) + front(-1) + sleeveFolds(w);
    o += both((s) => fold(`M${X(s, w - 6)} 262C${X(s, w - 30)} 310 ${X(s, w - 36)} 350 ${X(s, w - 40)} 400`, 0.22, 10) + seam(`M${X(s, 70)} 250C${X(s, 62)} 330 ${X(s, 64)} 400 ${X(s, 70)} ${long ? 470 : 430}`, p.c, 0.35, 1.6) +
      seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 174 ${X(s, w - 10)} 216 ${X(s, w)} 256`, p.c, 0.6, 2) +
      `<path d="M${X(s, 50)} 90C${X(s, 60)} 98 ${X(s, 70)} 106 ${X(s, 78)} 112L${X(s, 74)} 176L${X(s, 96)} 190C${X(s, 80)} 240 ${X(s, 40)} 300 ${X(s, s < 0 ? -16 : 0)} ${lap + 4}C${X(s, 14)} 260 ${X(s, 40)} 170 ${X(s, 50)} 90Z" fill="${p.pattern ? f : lapel}" stroke="${dark(p.c)}" stroke-opacity=".6" stroke-width="1.8"/>` + seam(`M${X(s, 74)} 176L${X(s, 50)} 158`, p.c, 0.6, 1.8) +
      (style === "trench" ? "" : `<path d="M${X(s, 40)} ${long ? 470 : 430}L${X(s, 104)} ${long ? 462 : 422}L${X(s, 105)} ${long ? 482 : 442}L${X(s, 41)} ${long ? 490 : 450}Z" fill="${p.pattern ? f : lapel}" stroke="${dark(p.c)}" stroke-opacity=".5"/>`) + [0, 1, 2].map((i) => `<circle cx="${X(s, w + 62)}" cy="${488 + i * 13}" r="3.4" fill="${p.metal ?? shade(p.c, -0.45)}"/>`).join(""));
    const bc = p.metal ?? shade(p.c, -0.5);
    if (style === "blazer") o += button(CX - 4, lap + 18, bc, 7) + button(CX - 4, lap + 78, bc, 7) + `<path d="M${CX + 56} 238L${CX + 98} 230L${CX + 98} 240L${CX + 57} 248Z" fill="${lapel}" stroke="${dark(p.c)}" stroke-opacity=".4"/>`;
    if (style === "overcoat") o += [0, 1, 2].map((i) => button(CX - 2, lap + 22 + i * 76, bc, 9)).join("");
    if (style === "trench") o += [0, 1, 2].map((i) => button(CX - 40, 326 + i * (i === 2 ? 74 : 44), bc, 8) + button(CX + 38, 326 + i * (i === 2 ? 74 : 44), bc, 8)).join("") + `<path d="M${CX - w + 2} 396C${CX - 40} 406 ${CX + 40} 406 ${CX + w - 2} 396V424C${CX + 40} 434 ${CX - 40} 434 ${CX - w + 2} 424Z" fill="${lapel}" stroke="${dark(p.c)}" stroke-opacity=".6"/><rect x="${CX - 20}" y="392" width="36" height="44" rx="4" fill="none" stroke="${shade(p.c, -0.55)}" stroke-width="6"/><path d="M${CX + 14} 408C${CX + 30} 440 ${CX + 34} 470 ${CX + 30} 508L${CX + 52} 512C${CX + 58} 470 ${CX + 48} 430 ${CX + 30} 404Z" fill="${lapel}" stroke="${dark(p.c)}" stroke-opacity=".5"/>` + both((s) => `<path d="M${X(s, 80)} 112L${X(s, w + 10)} 134L${X(s, w + 6)} 148L${X(s, 78)} 124Z" fill="${lapel}" stroke="${dark(p.c)}" stroke-opacity=".5"/>`);
    return o;
  },
  jacket(p: Paint & { style?: "denim" | "bomber" | "leather" | "puffer" }) {
    const st = p.style ?? "denim", w = 122, len = st === "puffer" ? 560 : 510, f = fillOf(p), th = st === "denim" ? "#d99a4e" : dark(p.c);
    let o = backNeck(52, p.c, 98) + `<path d="${torso({ sleeve: "long", w, len, neck: [50, 20], sleeveW: 52 })}" fill="${f}"/>`;
    if (st === "puffer") {
      for (let y = 176; y < len - 10; y += 54) o += `<path d="M${CX - w + 2} ${y}C${CX - 50} ${y + 14} ${CX + 50} ${y + 14} ${CX + w - 2} ${y}" stroke="#000" stroke-opacity=".5" stroke-width="3" fill="none"/>` + fold(`M${CX - w + 12} ${y + 12}C${CX - 50} ${y + 28} ${CX + 50} ${y + 28} ${CX + w - 12} ${y + 12}`, 0.32, 13);
      o += both((s) => [210, 262, 314, 366, 418, 470].map((y) => `<path d="M${X(s, w + 4 + (y - 210) * 0.06)} ${y + 12}C${X(s, w + 24)} ${y + 20} ${X(s, w + 44)} ${y + 12} ${X(s, w + 44 + (y - 210) * 0.09)} ${y}" stroke="#000" stroke-opacity=".45" stroke-width="3" fill="none"/>`).join("")) + `<path d="${sym([0, 56], [[40, 56, 58, 62, 60, 76], [66, 118], [30, 132, 14, 136, 0, 136]])}" fill="${shade(p.c, 0.05)}" stroke="${dark(p.c)}" stroke-opacity=".6"/>`;
    } else o += sleeveFolds(w) + bodyFolds(w, len);
    if (st === "denim") {
      o += shirtCollar(p.c, 98, 1.25) + both((s) => seam(`M${X(s, w - 4)} 214L${X(s, 8)} 214`, th, 0.9, 2, "5 3") + `<path d="M${X(s, 30)} 214H${X(s, 88)}V262L${X(s, 59)} 278L${X(s, 30)} 262Z" fill="${shade(p.c, -0.06)}" stroke="${th}" stroke-width="1.8" stroke-dasharray="5 3"/><path d="M${X(s, 28)} 206H${X(s, 90)}V226L${X(s, 59)} 240L${X(s, 28)} 226Z" fill="${shade(p.c, 0.04)}" stroke="${th}" stroke-width="1.6" stroke-dasharray="5 3"/>` + button(X(s, 59), 226, "#c08a4c", 4.6) + seam(`M${X(s, 40)} 278L${X(s, 22)} ${len - 26}M${X(s, 80)} 278L${X(s, 66)} ${len - 26}`, th, 0.8, 1.8, "5 3"));
      o += `<path d="M${CX - 12} 132H${CX + 12}V${len + 4}H${CX - 12}Z" fill="${shade(p.c, -0.04)}" stroke="${th}" stroke-width="1.6" stroke-dasharray="5 3"/>` + [160, 222, 284, 346, 408, 470].map((y) => button(CX, y, "#c08a4c", 5.4)).join("");
    }
    if (st === "leather") o += both((s) => `<path d="M${X(s, 48)} 92C${X(s, 62)} 100 ${X(s, 72)} 108 ${X(s, 80)} 114L${X(s, 70)} 166L${X(s, 94)} 184L${X(s, 22)} 276C${X(s, 20)} 210 ${X(s, 40)} 150 ${X(s, 48)} 92Z" fill="${shade(p.c, 0.1)}" stroke="${shade(p.c, 0.3)}" stroke-opacity=".55" stroke-width="1.6"/><path d="M${X(s, 48)} 390L${X(s, 100)} 350" stroke="${p.metal ?? "#cfd2d6"}" stroke-width="5"/>`) + `<path d="M${CX + 8} 190L${CX - 16} ${len - 4}" stroke="${p.metal ?? "#cfd2d6"}" stroke-width="6" stroke-dasharray="3 2"/>`;
    if (st === "bomber" || st === "puffer") o += `<path d="M${CX} 136V${len + 6}" stroke="${p.metal ?? "#b9bcc1"}" stroke-width="7" stroke-dasharray="3 2"/>` + both((s) => `<path d="M${X(s, 58)} 440L${X(s, 86)} 392" stroke="${dark(p.c)}" stroke-width="5"/>`);
    if (st !== "puffer" && st !== "leather") o += `<path d="M${CX - w} ${len - 28}C${CX - 40} ${len - 20} ${CX + 40} ${len - 20} ${CX + w} ${len - 28}V${len}C${CX + 40} ${len + 9} ${CX - 40} ${len + 9} ${CX - w} ${len}Z" fill="${shade(p.c, st === "bomber" ? -0.22 : -0.04)}" ${st === "denim" ? `stroke="${th}" stroke-width="1.6" stroke-dasharray="5 3"` : ""}/>` + (st === "bomber" ? rib(CX - w + 3, len - 26, w * 2 - 6, 28, p.c) + `<path d="${sym([0, 82], [[34, 80, 48, 80, 52, 86], [58, 112], [30, 128, 14, 130, 0, 130]])}" fill="${shade(p.c, -0.22)}"/>` + rib(CX - 50, 88, 100, 36, p.c) : "");
    return o + both((s) => seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 174 ${X(s, w - 10)} 216 ${X(s, w)} 252`, st === "denim" ? th : p.c, 0.7, 2, st === "denim" ? "5 3" : ""));
  },
  nehru(p: Paint) {
    const w = 112, f = fillOf(p), b = p.metal ?? "#c9a45c";
    return `<path d="M${CX - 44} 82C${CX - 20} 92 ${CX + 20} 92 ${CX + 44} 82L${CX + 40} 130H${CX - 40}Z" fill="${shade(p.c, -0.45)}"/><path d="${torso({ sleeve: "none", w, len: 560, neck: [48, 26], flare: 6 })}" fill="${f}"/>` + bodyFolds(w, 560) +
      both((s) => `<path d="M${X(s, 47)} 76C${X(s, 56)} 84 ${X(s, 58)} 96 ${X(s, 56)} 106C${X(s, 40)} 122 ${X(s, 20)} 130 ${X(s, 2)} 132L${X(s, 2)} 104C${X(s, 20)} 102 ${X(s, 38)} 92 ${X(s, 47)} 76Z" fill="${shade(p.c, 0.07)}" stroke="${dark(p.c)}" stroke-opacity=".6"/>` + seam(`M${X(s, w - 2)} 250C${X(s, w - 26)} 250 ${X(s, w - 16)} 170 ${X(s, w - 4)} 140`, p.c, 0.3, 1.4, "3 2") + `<path d="M${X(s, 46)} 424L${X(s, 96)} 418V434L${X(s, 46)} 440Z" fill="${shade(p.c, 0.06)}" stroke="${dark(p.c)}" stroke-opacity=".5"/>`) + seam(`M${CX} 132V566`, p.c, 0.8, 2) + [160, 224, 288, 352, 416].map((y) => button(CX - 9, y, b, 6)).join("") + `<path d="M${CX + 46} 226L${CX + 88} 222V234L${CX + 46} 238Z" fill="${shade(p.c, 0.08)}"/>`;
  },
  kurta(p: Paint & { style?: "kurta" | "pheran" }) {
    const ph = p.style === "pheran", w = ph ? 134 : 112, len = ph ? 672 : 656, f = fillOf(p), g = p.metal ?? "#d9bd7a";
    let o = backNeck(50, p.c) + `<path d="${torso({ sleeve: "long", w, len, neck: [50, 26], flare: ph ? 36 : 16, sleeveW: ph ? 78 : 50 })}" fill="${f}"/>` + sleeveFolds(w) + bodyFolds(w, len) + both((s) => fold(`M${X(s, 44)} 330C${X(s, 38)} 430 ${X(s, 56)} 540 ${X(s, 50)} ${len - 8}`, 0.16, 14) + (ph ? "" : seam(`M${X(s, w + 8)} ${len - 150}L${X(s, w + 14)} ${len}`, p.c, 0.8, 4)));
    if (ph) {
      const paisley = (x: number, y: number, k: number, r: number) => `<g transform="translate(${x} ${y}) scale(${k}) rotate(${r})"><path d="M0 16C-13 12-13-8 2-16C10-20 14-14 9-10C4-6 12 2 8 9C6 14 3 16 0 16Z" fill="none" stroke="${g}" stroke-width="2.4"/><path d="M0 9C-6 6-5-4 1-7" stroke="${g}" stroke-width="2" fill="none"/><circle cx="1" cy="3" r="2" fill="${g}"/></g>`;
      o += `<path d="M${CX - 58} 104C${CX - 56} 220 ${CX - 34} 284 ${CX} 316C${CX + 34} 284 ${CX + 56} 220 ${CX + 58} 104" fill="${shade(p.c, -0.12)}" stroke="${g}" stroke-width="4"/><path d="M${CX - 46} 116C${CX - 44} 210 ${CX - 28} 264 ${CX} 290C${CX + 28} 264 ${CX + 44} 210 ${CX + 46} 116" fill="none" stroke="${g}" stroke-width="2" stroke-dasharray="2 5"/>` + both((s) => paisley(X(s, 33), 168, 0.85, s * 10) + paisley(X(s, 24), 222, 0.8, s * 16)) + paisley(CX, 262, 0.75, 0);
      for (let x = -150; x <= 150; x += 30) o += paisley(CX + x, len - 32 - Math.abs(x) * 0.02, 0.62, 0);
      o += `<path d="M${CX - 166} ${len - 54}C${CX - 60} ${len - 46} ${CX + 60} ${len - 46} ${CX + 166} ${len - 54}" stroke="${g}" stroke-width="3" fill="none"/><path d="M${CX - 169} ${len - 10}C${CX - 60} ${len} ${CX + 60} ${len} ${CX + 169} ${len - 10}" stroke="${g}" stroke-width="3" fill="none"/>` + both((s) => `<path d="M${X(s, w + 72)} 500C${X(s, w + 50)} 512 ${X(s, w + 20)} 512 ${X(s, w - 2)} 506" stroke="${g}" stroke-width="4" fill="none"/><path d="M${X(s, w + 72)} 488C${X(s, w + 50)} 500 ${X(s, w + 20)} 500 ${X(s, w)} 494" stroke="${g}" stroke-width="2" fill="none" stroke-dasharray="2 4"/>`);
    } else o += `<path d="M${CX - 13} 124H${CX + 13}V318L${CX} 330L${CX - 13} 318Z" fill="${shade(p.c, 0.06)}" stroke="${g}" stroke-width="1.8"/>` + [152, 190, 228, 266].map((y) => button(CX, y, g, 4.4)).join("");
    return o + `<path d="M${CX - 50} 88C${CX - 46} 116 ${CX - 26} 130 ${CX} 131S${CX + 46} 116 ${CX + 50} 88" fill="none" stroke="${ph ? g : shade(p.c, 0.05)}" stroke-width="${ph ? 8 : 15}"/>` + both((s) => seam(`M${X(s, w + 8)} 132C${X(s, w - 8)} 174 ${X(s, w - 10)} 216 ${X(s, w)} 252`, p.c, 0.45, 2));
  },
  trousers(p: Paint & { style?: "jeans" | "chinos" | "tailored" | "wide" | "joggers" | "churidar" }) {
    const st = p.style ?? "chinos", f = fillOf(p), wide = st === "wide" ? 42 : st === "tailored" ? 6 : st === "churidar" ? -16 : 0, inner = st === "wide" ? 8 : st === "churidar" ? 26 : 20, th = st === "jeans" ? "#cf9148" : dark(p.c);
    const out = 88 + wide;
    let o = `<path d="M${CX - 80} 70C${CX - 30} 82 ${CX + 30} 82 ${CX + 80} 70L${CX + 78} 100H${CX - 78}Z" fill="${shade(p.c, -0.4)}"/><path d="${sym([0, 82], [[40, 82, 66, 78, 82, 70], [92, 130, 108, 180, 110, 250], [112, 400, out + 6, 540, out, 672], [out - 24, 680, inner + 24, 680, inner, 676], [inner - 2, 520, 12, 400, 5, 290], [0, 282]])}" fill="${f}"/>`;
    o += both((s) => fold(`M${X(s, 6)} 292C${X(s, 34)} 304 ${X(s, 60)} 300 ${X(s, 88)} 284`, 0.26, 9) + fold(`M${X(s, 14)} 330C${X(s, 36)} 344 ${X(s, 54)} 342 ${X(s, 70)} 330`, 0.18, 9) + (["tailored", "wide"].includes(st) ? `<path d="M${X(s, 54)} 150C${X(s, 60)} 300 ${X(s, 58 + wide / 2)} 480 ${X(s, 55 + wide / 2)} 676" stroke="#000" stroke-opacity=".28" stroke-width="2.4" fill="none"/><path d="M${X(s, 51)} 150C${X(s, 57)} 300 ${X(s, 55 + wide / 2)} 480 ${X(s, 52 + wide / 2)} 676" stroke="#fff" stroke-opacity=".25" stroke-width="2.4" fill="none"/>` : fold(`M${X(s, 40)} 440C${X(s, 56)} 456 ${X(s, 76)} 452 ${X(s, 92)} 440`, 0.2, 8) + fold(`M${X(s, 34)} 610C${X(s, 52)} 626 ${X(s, 66)} 622 ${X(s, 84)} 612`, 0.24, 8)));
    o += `<path d="M${CX - 82} 70C${CX - 30} 84 ${CX + 30} 84 ${CX + 82} 70L${CX + 86} 98C${CX + 30} 112 ${CX - 30} 112 ${CX - 86} 98Z" fill="${shade(p.c, st === "joggers" ? -0.12 : 0.03)}" stroke="${dark(p.c)}" stroke-opacity=".5"/>`;
    if (st === "joggers") o += rib(CX - 80, 80, 160, 26, p.c) + both((s) => `<path d="M${X(s, 8)} 104C${X(s, 14)} 140 ${X(s, 10)} 160 ${X(s, 14)} 186" stroke="${shade(p.c, 0.55)}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M${X(s, out + 1)} 640L${X(s, out)} 674C${X(s, 60)} 682 ${X(s, 40)} 682 ${X(s, 20)} 676L${X(s, 19)} 642Z" fill="${shade(p.c, -0.12)}"/>`);
    else {
      o += seam(`M${CX} 108V282M${CX + 2} 246C${CX + 24} 238 ${CX + 26} 200 ${CX + 26} 110`, th, 0.7, 2, st === "jeans" ? "5 3" : "") + both((s) => st === "jeans" ? `<path d="M${X(s, 40)} 108C${X(s, 44)} 140 ${X(s, 70)} 152 ${X(s, 101)} 148" stroke="${th}" stroke-width="2.2" fill="none" stroke-dasharray="5 3"/><path d="M${X(s, 48)} 109C${X(s, 52)} 132 ${X(s, 74)} 142 ${X(s, 99)} 139" stroke="${th}" stroke-width="1.6" fill="none" stroke-dasharray="5 3"/>` : `<path d="M${X(s, 58)} 108L${X(s, 96)} 180" stroke="${dark(p.c)}" stroke-opacity=".7" stroke-width="2.6"/>`) + both((s) => [36, 70].map((x) => `<rect x="${X(s, x) - 4}" y="${76 - x * 0.05}" width="8" height="34" fill="${shade(p.c, -0.06)}" stroke="${th}" stroke-opacity=".6"/>`).join("")) + button(CX, 95, st === "jeans" ? "#c08a4c" : shade(p.c, -0.35), 6);
      if (st === "jeans") o += both((s) => `<path d="M${X(s, out)} 660C${X(s, 60)} 668 ${X(s, 40)} 668 ${X(s, 20)} 664" stroke="${th}" stroke-width="2" stroke-dasharray="5 3" fill="none"/><path d="M${X(s, 58)} 230C${X(s, 64)} 340 ${X(s, 60)} 420 ${X(s, 58)} 470" stroke="#fff" stroke-opacity=".28" stroke-width="42" stroke-linecap="round" fill="none" filter="url(#softer)"/>`);
      if (st === "churidar") o += both((s) => [540, 562, 584, 606, 628, 650].map((y) => fold(`M${X(s, 28)} ${y}C${X(s, 44)} ${y + 9} ${X(s, 56)} ${y + 8} ${X(s, 70)} ${y - 2}`, 0.26, 6)).join(""));
    }
    return o;
  },
  shorts(p: Paint) {
    const f = fillOf(p);
    return `<path d="M${CX - 92} 180C${CX - 30} 194 ${CX + 30} 194 ${CX + 92} 180L${CX + 88} 212H${CX - 88}Z" fill="${shade(p.c, -0.4)}"/><path d="${sym([0, 194], [[40, 194, 70, 190, 94, 180], [112, 260, 132, 400, 142, 520], [110, 536, 50, 540, 22, 534], [18, 470, 8, 420, 0, 404]])}" fill="${f}"/>` + both((s) => fold(`M${X(s, 8)} 412C${X(s, 40)} 424 ${X(s, 70)} 416 ${X(s, 100)} 396`, 0.24, 10) + `<path d="M${X(s, 64)} 222L${X(s, 108)} 300" stroke="${dark(p.c)}" stroke-opacity=".7" stroke-width="2.6"/>` + seam(`M${X(s, 141)} 500C${X(s, 100)} 518 ${X(s, 50)} 520 ${X(s, 21)} 514`, p.c, 0.45, 1.6, "4 3")) + `<path d="M${CX - 94} 180C${CX - 30} 196 ${CX + 30} 196 ${CX + 94} 180L${CX + 99} 210C${CX + 30} 226 ${CX - 30} 226 ${CX - 99} 210Z" fill="${shade(p.c, 0.03)}" stroke="${dark(p.c)}" stroke-opacity=".5"/>` + seam(`M${CX} 222V404M${CX + 2} 360C${CX + 24} 350 ${CX + 28} 310 ${CX + 28} 224`, p.c, 0.6, 2) + button(CX, 208, shade(p.c, -0.4), 6);
  },
  skirt(p: Paint) {
    const f = fillOf(p);
    let o = `<path d="${sym([0, 130], [[40, 130, 60, 128, 76, 122], [104, 260, 156, 470, 178, 610], [120, 640, 50, 646, 0, 646]])}" fill="${f}"/>`;
    for (const x of [-60, -40, -20, 0, 20, 40, 60]) o += `<path d="M${CX + x} 156L${CX + x * 2.5} 638" stroke="#000" stroke-opacity=".4" stroke-width="2.4"/>` + fold(`M${CX + x + 7} 170L${CX + x * 2.5 + 15} 632`, 0.26, 12);
    return o + `<path d="M${CX - 76} 120C${CX - 30} 134 ${CX + 30} 134 ${CX + 76} 120L${CX + 82} 150C${CX + 30} 166 ${CX - 30} 166 ${CX - 82} 150Z" fill="${shade(p.c, 0.05)}" stroke="${dark(p.c)}" stroke-opacity=".5"/>`;
  },
  dress(p: Paint) {
    const f = fillOf(p);
    let o = backNeck(46, p.c, 88) + `<path d="${sym([0, 176], [[20, 160, 42, 124, 48, 88], [76, 94, 96, 104, 110, 118], [136, 140, 160, 190, 168, 232], [146, 246, 126, 250, 112, 252], [104, 238, 96, 232, 92, 226], [86, 270, 78, 300, 76, 330], [104, 430, 140, 560, 158, 668], [100, 690, 50, 694, 0, 694]])}" fill="${f}"/>`;
    for (const x of [-54, -26, 4, 32, 58]) o += fold(`M${CX + x} 350C${CX + x * 1.3} 460 ${CX + x * 1.9} 580 ${CX + x * 2.2} 680`, 0.24, 13);
    return o + both((s) => seam(`M${X(s, 48)} 88C${X(s, 44)} 130 ${X(s, 20)} 164 ${X(s, -14)} 190`, p.c, 0.6, 2) + fold(`M${X(s, 88)} 232C${X(s, 60)} 270 ${X(s, 34)} 300 ${X(s, 20)} 322`, 0.2, 9) + seam(`M${X(s, 110)} 118C${X(s, 94)} 150 ${X(s, 88)} 190 ${X(s, 92)} 226`, p.c, 0.45)) + `<path d="M${CX - 76} 322C${CX - 30} 332 ${CX + 30} 332 ${CX + 76} 322V344C${CX + 30} 354 ${CX - 30} 354 ${CX - 77} 344Z" fill="${shade(p.c, -0.1)}"/><path d="M${CX + 40} 338C${CX + 52} 390 ${CX + 48} 430 ${CX + 58} 470L${CX + 74} 464C${CX + 66} 420 ${CX + 66} 380 ${CX + 54} 336Z" fill="${shade(p.c, -0.08)}"/><ellipse cx="${CX + 48}" cy="334" rx="13" ry="12" fill="${shade(p.c, 0.04)}" stroke="${dark(p.c)}" stroke-opacity=".5"/>`;
  },
};

/* Footwear is drawn once in profile and paired by the frame below. */
const shoe = {
  sneaker(p: Paint) {
    const s = p.sole ?? "#f3f1ec", a = p.c2 ?? shade(p.c, -0.12);
    const lace = [0, 1, 2, 3, 4].map((i) => { const x = 184 + i * 27, y = 154 + i * 11.5; return `<path d="M${x} ${y}C${x + 4} ${y + 12} ${x - 2} ${y + 22} ${x - 10} ${y + 30}" stroke="#000" stroke-opacity=".3" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M${x} ${y - 2}C${x + 4} ${y + 10} ${x - 2} ${y + 20} ${x - 10} ${y + 28}" stroke="${shade(p.c, 0.6)}" stroke-width="7.5" stroke-linecap="round" fill="none"/>`; }).join("");
    return `<path d="M56 250C48 214 54 172 74 144C96 134 122 146 146 148C158 138 172 134 184 142C224 166 268 184 318 194C384 202 446 214 454 258H58Z" fill="${p.c}"/><path d="M74 144C96 134 122 146 146 148C146 160 142 168 134 172C112 170 92 166 66 172C68 160 70 152 74 144Z" fill="${shade(p.c, -0.5)}"/><path d="M146 148C158 138 172 134 184 142L300 190C284 206 258 208 236 202C200 194 168 176 146 148Z" fill="${shade(p.c, -0.1)}"/><path d="M56 250C50 218 54 190 64 170C82 172 96 174 104 178C112 200 112 226 108 254H58Z" fill="${a}"/><path d="M340 252C338 226 348 208 366 199C420 206 450 220 454 258H340Z" fill="${shade(p.c, -0.05)}" stroke="${dark(p.c)}" stroke-opacity=".35"/>${lace}` +
      seam("M140 166C170 196 210 214 258 216C276 218 288 230 292 250", p.c, 0.5, 2) + seam("M136 176C168 206 208 222 252 224", p.c, 0.35, 1.5, "4 3") + `<path d="M150 250C176 216 214 214 252 240C226 236 198 238 176 252Z" fill="${a}"/>` + [380, 396, 412].map((x) => `<circle cx="${x}" cy="${222 + (x - 380) * 0.12}" r="2.6" fill="#0006"/>`).join("") +
      `<path d="M48 244C150 254 330 254 456 244C468 260 468 280 454 291H62C46 284 42 262 48 244Z" fill="${s}"/><path d="M48 266C160 274 330 274 462 266" stroke="#000" stroke-opacity=".18" stroke-width="2.4" fill="none"/><path d="M62 289H454" stroke="#000" stroke-opacity=".3" stroke-width="5"/>`;
  },
  loafer(p: Paint) {
    return `<path d="M60 258C54 218 62 180 82 166C118 160 160 172 196 188C240 172 300 178 350 200C408 218 452 232 456 262H62Z" fill="${p.c}"/><path d="M82 166C118 160 160 172 196 188C190 200 184 206 172 210C140 200 108 196 78 200C76 188 78 176 82 166Z" fill="${shade(p.c, -0.55)}"/><path d="M196 188C240 172 300 178 350 200C330 222 280 232 226 226C210 216 198 204 196 188Z" fill="${shade(p.c, 0.1)}" stroke="${dark(p.c)}" stroke-opacity=".7" stroke-width="2.2"/>` + seam("M206 196C246 184 300 190 338 204", p.c, 0.5, 1.6, "4 3") + `<path d="M186 184C206 200 220 232 214 260L254 260C260 230 250 200 232 178Z" fill="${shade(p.c, -0.08)}" stroke="${dark(p.c)}" stroke-opacity=".7"/>` + (p.metal ? `<path d="M206 214L246 208" stroke="${p.metal}" stroke-width="8" stroke-linecap="round"/><circle cx="208" cy="214" r="7" fill="none" stroke="${p.metal}" stroke-width="4"/><circle cx="246" cy="208" r="7" fill="none" stroke="${p.metal}" stroke-width="4"/>` : `<path d="M214 216L246 212" stroke="#000" stroke-opacity=".5" stroke-width="7" stroke-linecap="round"/>`) + `<path d="M300 232C350 214 410 224 440 250" stroke="#fff" stroke-opacity=".35" stroke-width="9" fill="none" filter="url(#soft)"/><path d="M56 256H458C464 266 462 276 454 280H168L160 296H62C56 286 54 270 56 256Z" fill="${p.sole ?? "#2a1d16"}"/><path d="M58 262H458" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>`;
  },
  derby(p: Paint) {
    return `<path d="M60 256C54 206 62 160 82 134C110 124 150 128 174 140C196 158 222 176 254 186C330 196 446 216 458 260H62Z" fill="${p.c}"/><path d="M82 134C110 124 150 128 174 140C172 150 166 158 158 162C130 154 104 154 76 160Z" fill="${shade(p.c, -0.55)}"/>` + `<path d="M130 256C128 210 150 176 176 160C204 172 244 196 252 256Z" fill="${shade(p.c, 0.07)}" stroke="${dark(p.c)}" stroke-opacity=".8" stroke-width="2"/>` + [0, 1, 2, 3].map((i) => `<path d="M${184 + i * 17} ${158 + i * 9}l-7 19" stroke="${shade(p.c, 0.22)}" stroke-width="5" stroke-linecap="round"/>`).join("") + seam("M340 256C340 230 348 214 356 206", p.c, 0.8, 2.4) + seam("M348 256C348 232 354 218 363 208", p.c, 0.5, 1.4, "3 3") + `<path d="M310 214C370 214 420 226 444 248" stroke="#fff" stroke-opacity=".5" stroke-width="10" fill="none" filter="url(#soft)"/><path d="M56 254H460C468 264 464 276 456 279H172L164 298H62C54 288 52 268 56 254Z" fill="${p.sole ?? "#1d1512"}"/><path d="M58 260H460" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>`;
  },
  boot(p: Paint) {
    return `<path d="M70 256C62 190 66 90 70 24C104 16 158 16 188 24C190 80 196 132 220 156C270 186 440 196 452 258H72Z" fill="${p.c}"/><path d="M70 24C104 16 158 16 188 24C160 34 100 34 70 24Z" fill="${shade(p.c, -0.55)}"/><path d="M106 24C102 80 106 130 132 158C156 132 160 80 156 24C140 28 122 28 106 24Z" fill="${shade(p.c, -0.4)}"/>` + rib(108, 32, 46, 100, p.c) + `<path d="M118 4H142V32H118Z" fill="${shade(p.c, -0.2)}"/>` + fold("M196 128C176 146 150 164 120 174", 0.35, 10) + fold("M222 160C196 184 176 190 150 200", 0.28, 9) + `<path d="M300 200C360 206 420 218 440 246" stroke="#fff" stroke-opacity=".4" stroke-width="11" fill="none" filter="url(#soft)"/><path d="M64 252H456C464 264 462 276 452 280H176L168 300H68C60 290 58 268 64 252Z" fill="${p.sole ?? "#231812"}"/><path d="M66 258H456" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>`;
  },
  heel(p: Paint) {
    return `<path d="M76 132C96 118 128 128 142 150C190 196 262 226 330 224C376 214 446 236 462 272C420 284 350 282 300 272C220 256 150 214 104 190C82 176 70 154 76 132Z" fill="${p.c}"/><path d="M84 136C104 128 126 138 140 154C188 200 262 232 326 230C250 246 170 206 112 166C96 156 88 146 84 136Z" fill="${shade(p.c, -0.5)}"/><path d="M80 164C92 184 112 196 128 204C116 230 112 264 112 298H100C98 250 92 204 80 164Z" fill="${shade(p.c, -0.14)}"/><path d="M104 192C150 216 220 260 300 274C350 284 420 286 464 274C466 282 462 288 452 290C390 296 330 292 288 284C214 268 156 230 104 200Z" fill="${p.sole ?? "#2a1d16"}"/><path d="M350 232C400 232 436 248 450 264" stroke="#fff" stroke-opacity=".5" stroke-width="8" fill="none" filter="url(#soft)"/>`;
  },
  jutti(p: Paint) {
    const g = p.metal ?? "#d9bd7a";
    return `<path d="M66 262C60 224 66 196 84 184C120 182 150 200 176 226C220 240 262 214 300 210C360 206 420 224 452 236C470 236 474 214 462 204C490 212 488 258 454 264H66Z" fill="${p.c}"/><path d="M84 184C120 182 150 200 176 226C150 232 104 224 74 212C76 200 78 192 84 184Z" fill="${shade(p.c, -0.5)}"/><path d="M180 228C224 240 264 214 302 212" stroke="${g}" stroke-width="5" fill="none"/><path d="M72 214C104 226 150 236 182 230" stroke="${g}" stroke-width="4" fill="none"/>` + [[240, 246], [282, 236], [326, 232], [370, 236], [412, 244], [110, 244], [150, 250]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="8" fill="none" stroke="${g}" stroke-width="2.4"/><circle r="2.6" fill="${g}"/></g>`).join("") + `<path d="M62 260H470C468 272 462 278 450 278H70C62 276 60 268 62 260Z" fill="${p.sole ?? "#8a5a34"}"/>`;
  },
  sandal(p: Paint) {
    return `<path d="M66 246C160 262 330 266 456 250C464 262 462 274 450 282H78C66 276 62 260 66 246Z" fill="${p.sole ?? "#6e4a30"}"/><path d="M70 240C170 254 330 258 452 242L456 252C330 268 160 264 66 248Z" fill="#c79d6b"/><path d="M280 250C286 206 320 184 366 190C396 200 414 222 420 246L394 250C384 226 366 212 346 212C324 214 312 230 308 252Z" fill="${p.c}"/><path d="M214 252C216 204 240 172 280 164L294 184C262 194 244 216 242 254Z" fill="${p.c}"/><path d="M72 246C64 200 76 160 104 146C160 136 230 146 284 170L278 190C226 168 160 160 112 170C96 184 92 214 98 250Z" fill="${p.c}"/><rect x="146" y="142" width="26" height="28" rx="4" fill="none" stroke="${p.metal ?? "#cfae6a"}" stroke-width="5"/>`;
  },
};

const things = {
  tote(p: Paint) {
    const h = p.c2 ?? shade(p.c, -0.35);
    return both((s) => `<path d="M${X(s, 72)} 270C${X(s, 70)} 60 ${X(s, 20)} 60 ${X(s, 0)} 60" fill="none" stroke="${shade(h, -0.25)}" stroke-width="15"/>`) + `<path d="${sym([0, 252], [[150, 246], [160, 380, 168, 520, 172, 636], [120, 652, 50, 654, 0, 654]])}" fill="${fillOf(p)}"/>` + both((s) => fold(`M${X(s, 140)} 300C${X(s, 120)} 400 ${X(s, 136)} 520 ${X(s, 128)} 630`, 0.2, 16) + `<path d="M${X(s, 72)} 330C${X(s, 74)} 130 ${X(s, 30)} 96 ${X(s, 0)} 96" fill="none" stroke="${h}" stroke-width="16"/><rect x="${X(s, 72) - 14}" y="282" width="28" height="60" rx="4" fill="${h}"/>` + button(X(s, 72), 298, p.metal ?? "#cfae6a", 5) + button(X(s, 72), 326, p.metal ?? "#cfae6a", 5)) + seam(`M${CX - 151} 266C${CX - 50} 274 ${CX + 50} 274 ${CX + 151} 266`, p.c, 0.5, 2, "5 3");
  },
  crossbody(p: Paint) {
    const m = p.metal ?? "#cfae6a";
    return `<path d="M${CX - 132} 330C${CX - 150} 40 ${CX + 150} 40 ${CX + 132} 330" fill="none" stroke="${shade(p.c, -0.2)}" stroke-width="11"/><path d="${sym([0, 306], [[120, 306, 146, 308, 150, 332], [156, 420, 158, 480, 152, 540], [146, 566, 110, 572, 0, 572]])}" fill="${p.c}"/><path d="${sym([0, 300], [[120, 300, 148, 304, 150, 330], [154, 390, 140, 450, 90, 470], [60, 480, 30, 482, 0, 482]])}" fill="${shade(p.c, 0.08)}" stroke="${dark(p.c)}" stroke-opacity=".8" stroke-width="2.4"/>` + seam(`M${CX - 138} 330C${CX - 142} 386 ${CX - 128} 440 ${CX - 86} 458C${CX - 50} 470 ${CX + 50} 470 ${CX + 86} 458C${CX + 128} 440 ${CX + 142} 386 ${CX + 138} 330`, p.c, 0.6, 1.8, "5 3") + `<rect x="${CX - 21}" y="462" width="42" height="34" rx="6" fill="${m}"/><rect x="${CX - 12}" y="472" width="24" height="14" rx="3" fill="${shade(m, -0.35)}"/>` + both((s) => `<circle cx="${X(s, 133)}" cy="326" r="13" fill="none" stroke="${m}" stroke-width="6"/>`);
  },
  backpack(p: Paint) {
    const l = p.c2 ?? "#8a5a34";
    return both((s) => `<path d="M${X(s, 90)} 200C${X(s, 190)} 260 ${X(s, 190)} 480 ${X(s, 130)} 590" fill="none" stroke="${shade(p.c, -0.25)}" stroke-width="22"/>`) + `<path d="M${CX - 34} 130C${CX - 34} 70 ${CX + 34} 70 ${CX + 34} 130" fill="none" stroke="${l}" stroke-width="13"/><path d="${sym([0, 116], [[90, 116, 138, 150, 142, 250], [148, 400, 150, 520, 142, 606], [136, 634, 90, 640, 0, 640]])}" fill="${p.c}"/><path d="${sym([0, 420], [[80, 420, 108, 424, 110, 446], [114, 590], [108, 616, 70, 618, 0, 618]])}" fill="${shade(p.c, 0.07)}" stroke="${dark(p.c)}" stroke-opacity=".7" stroke-width="2.4"/><path d="${sym([0, 112], [[96, 112, 142, 160, 144, 262], [146, 330], [100, 350, 50, 354, 0, 354]])}" fill="${shade(p.c, 0.04)}" stroke="${dark(p.c)}" stroke-opacity=".8" stroke-width="2.4"/>` + both((s) => `<rect x="${X(s, 62) - 12}" y="300" width="24" height="150" rx="4" fill="${l}"/><rect x="${X(s, 62) - 17}" y="396" width="34" height="26" rx="3" fill="none" stroke="${p.metal ?? "#cfae6a"}" stroke-width="5"/>`);
  },
  briefcase(p: Paint) {
    const m = p.metal ?? "#c9ccd1";
    return `<path d="M${CX - 62} 290C${CX - 62} 200 ${CX + 62} 200 ${CX + 62} 290" fill="none" stroke="${shade(p.c, -0.2)}" stroke-width="17"/><path d="${sym([0, 280], [[170, 280, 200, 284, 202, 306], [208, 420, 208, 500, 202, 566], [198, 584, 170, 586, 0, 586]])}" fill="${p.c}"/><path d="${sym([0, 276], [[170, 276, 200, 282, 202, 306], [204, 360, 204, 400, 200, 430], [120, 446, 60, 448, 0, 448]])}" fill="${shade(p.c, 0.07)}" stroke="${dark(p.c)}" stroke-opacity=".9" stroke-width="2.4"/>` + both((s) => `<rect x="${X(s, 104) - 13}" y="276" width="26" height="206" rx="4" fill="${shade(p.c, -0.1)}" stroke="${dark(p.c)}" stroke-opacity=".8"/><rect x="${X(s, 104) - 18}" y="430" width="36" height="28" rx="3" fill="none" stroke="${m}" stroke-width="6"/>`) + seam(`M${CX - 192} 300C${CX - 60} 290 ${CX + 60} 290 ${CX + 192} 300`, p.c, 0.5, 1.8, "5 3");
  },
  belt(p: Paint) {
    const m = p.metal ?? "#cfd2d6";
    return `<ellipse cx="300" cy="370" rx="186" ry="118" fill="none" stroke="${shade(p.c, -0.4)}" stroke-width="44"/><ellipse cx="300" cy="352" rx="186" ry="118" fill="none" stroke="${p.c}" stroke-width="40"/><ellipse cx="300" cy="352" rx="200" ry="130" fill="none" stroke="${shade(p.c, 0.35)}" stroke-opacity=".6" stroke-width="2" stroke-dasharray="6 4"/><path d="M300 470C240 470 190 466 130 440C104 430 96 474 120 486C190 514 250 514 330 512Z" fill="${shade(p.c, 0.06)}" stroke="${dark(p.c)}"/>` + [150, 178, 206, 234].map((x, i) => `<ellipse cx="${x}" cy="${468 + i * 6}" rx="4.5" ry="4" fill="#0009"/>`).join("") + `<rect x="276" y="438" width="74" height="82" rx="9" fill="none" stroke="${m}" stroke-width="12"/><path d="M280 482H346" stroke="${m}" stroke-width="8" stroke-linecap="round"/><path d="M280 440H344" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>`;
  },
  scarf(p: Paint) {
    const f = fillOf(p); let fr = "";
    for (let i = 0; i < 11; i++) fr += `<path d="M${200 + i * 10.4} 632l${(i % 3) - 1} 42" stroke="${shade(p.c, -0.12)}" stroke-width="4.6" stroke-linecap="round"/><path d="M${330 + i * 9.6} 574l${(i % 2) * 3 - 1} 40" stroke="${shade(p.c, -0.2)}" stroke-width="4.6" stroke-linecap="round"/>`;
    return fr + `<path d="M322 250C330 360 330 470 326 578H436C444 460 430 340 400 240Z" fill="${f}"/><path d="M322 250C330 360 330 470 326 578H436C444 460 430 340 400 240Z" fill="#000" fill-opacity=".14"/><path d="M196 636C190 500 196 380 214 250L330 262C318 380 312 500 312 636Z" fill="${f}"/>` + fold("M250 280C240 400 244 520 240 630", 0.22, 16) + fold("M386 290C396 380 398 480 394 570", 0.22, 14) + `<path d="M150 190C160 96 440 90 452 190C460 268 380 310 300 308C220 306 144 274 150 190Z" fill="${f}"/><path d="M206 184C220 136 384 134 396 184C392 214 340 224 300 224C256 224 212 214 206 184Z" fill="${shade(p.c, -0.52)}"/>` + fold("M160 220C220 280 380 286 444 224", 0.3, 12) + fold("M180 160C230 116 370 112 424 162", 0.22, 9) + fold("M176 246C240 300 360 302 426 250", 0.2, 9);
  },
  shawl(p: Paint) {
    const f = fillOf(p), g = p.metal ?? "#d9bd7a"; let fr = "", pa = "";
    for (let i = 0; i < 36; i++) fr += `<path d="M${122 + i * 10.2} 590l${(i % 3) - 1} 30" stroke="${shade(p.c, -0.15)}" stroke-width="3.2" stroke-linecap="round"/>`;
    for (let i = 0; i < 7; i++) pa += `<g transform="translate(${152 + i * 50} 528) scale(1.25)"><path d="M0 16C-13 12-13-8 2-16C10-20 14-14 9-10C4-6 12 2 8 9C6 14 3 16 0 16Z" fill="${g}" fill-opacity=".25" stroke="${g}" stroke-width="2"/><circle cx="1" cy="4" r="2.4" fill="${g}"/></g>`;
    return fr + `<path d="M112 210C200 196 400 196 488 210L492 588C400 600 200 600 108 588Z" fill="${f}"/><path d="M112 210C200 196 400 196 488 210L489 330C400 344 200 344 111 330Z" fill="#fff" fill-opacity=".07"/>` + fold("M111 334C200 348 400 348 489 334", 0.34, 9) + fold("M200 360C194 440 206 520 200 584", 0.14, 18) + fold("M396 360C404 440 392 520 398 584", 0.14, 18) + `<path d="M109 490C200 502 400 502 491 490M108 566C200 578 400 578 492 566" stroke="${g}" stroke-width="3.4" fill="none"/>` + pa;
  },
  tie(p: Paint) {
    const f = fillOf(p);
    return `<path d="M262 90H338L322 156H278Z" fill="${f}"/><path d="M278 156H322L352 560L300 640L248 560Z" fill="${f}"/>` + fold("M300 170C292 300 296 430 288 600", 0.22, 9) + `<path d="M278 156H322" stroke="#000" stroke-opacity=".5" stroke-width="4"/>`;
  },
  beanie(p: Paint) {
    return `<path d="${sym([0, 170], [[110, 170, 176, 260, 180, 420], [120, 440, 60, 444, 0, 444]])}" fill="${fillOf(p)}"/><clipPath id="crown"><path d="${sym([0, 172], [[110, 172, 174, 262, 178, 420], [0, 440]])}"/></clipPath><g clip-path="url(#crown)">${rib(124, 170, 352, 270, p.c)}</g>` + `<path d="${sym([0, 404], [[90, 404, 150, 400, 186, 388], [194, 440, 194, 480, 188, 516], [140, 532, 80, 536, 0, 536]])}" fill="${shade(p.c, 0.05)}" stroke="${dark(p.c)}" stroke-opacity=".6"/>` + rib(118, 402, 364, 126, p.c);
  },
  sunglasses(p: Paint) {
    const l = p.c2 ?? "#2c2a26";
    return both((s) => `<path d="M${X(s, 214)} 318C${X(s, 236)} 340 ${X(s, 240)} 400 ${X(s, 226)} 446" fill="none" stroke="${shade(p.c, -0.15)}" stroke-width="13" stroke-linecap="round"/><path d="M${X(s, 26)} 330C${X(s, 60)} 296 ${X(s, 190)} 292 ${X(s, 216)} 316C${X(s, 222)} 380 ${X(s, 190)} 440 ${X(s, 124)} 440C${X(s, 58)} 440 ${X(s, 28)} 392 ${X(s, 26)} 330Z" fill="${p.c}"/><path d="M${X(s, 42)} 338C${X(s, 70)} 312 ${X(s, 180)} 310 ${X(s, 200)} 328C${X(s, 204)} 380 ${X(s, 176)} 424 ${X(s, 124)} 424C${X(s, 70)} 424 ${X(s, 44)} 388 ${X(s, 42)} 338Z" fill="${l}"/>`) + `<path d="M150 330C190 322 230 324 250 336L170 410C142 392 138 356 150 330Z M390 328C420 322 450 322 470 330L402 404C384 384 380 352 390 328Z" fill="#fff" fill-opacity=".2"/><path d="M274 344C284 326 316 326 326 344" fill="none" stroke="${p.c}" stroke-width="15"/>`;
  },
  watch(p: Paint) {
    const m = p.metal ?? "#cfd2d6", dial = p.c2 ?? "#f7f5ef"; let ticks = "";
    for (let i = 0; i < 12; i++) ticks += `<path d="M300 ${i % 3 ? 292 : 290}V${i % 3 ? 302 : 308}" transform="rotate(${i * 30} 300 360)" stroke="${shade(m, -0.45)}" stroke-width="${i % 3 ? 3 : 5}"/>`;
    return `<path d="M258 270C262 180 264 110 268 62H332C336 110 338 180 342 270Z" fill="${p.c}"/><path d="M258 450C262 540 264 610 270 664C290 674 310 674 330 664C336 610 338 540 342 450Z" fill="${p.c}"/>` + (p.fabric === "leather" ? seam("M268 260L276 74M332 260L324 74M268 460L278 654M332 460L322 654", shade(p.c, 0.5), 0.9, 2, "6 4") + [540, 566, 592, 618].map((y) => `<ellipse cx="300" cy="${y}" rx="4" ry="5" fill="#0008"/>`).join("") + `<rect x="260" y="56" width="80" height="26" rx="6" fill="none" stroke="${m}" stroke-width="8"/>` : [84, 112, 140, 168, 196, 224, 500, 528, 556, 584, 612, 640].map((y) => `<path d="M262 ${y}H338" stroke="#000" stroke-opacity=".35" stroke-width="3"/>`).join("") + seam("M284 66V270M316 66V270M284 450V664M316 450V664", p.c, 0.6, 2.4)) +
      `<rect x="394" y="346" width="20" height="28" rx="5" fill="${shade(m, -0.15)}"/><circle cx="300" cy="360" r="100" fill="${shade(m, -0.25)}"/><circle cx="300" cy="360" r="96" fill="${m}"/><circle cx="300" cy="360" r="82" fill="${shade(m, -0.4)}"/><circle cx="300" cy="360" r="78" fill="${dial}"/>${ticks}<path d="M300 360L262 326" stroke="${shade(m, -0.6)}" stroke-width="7" stroke-linecap="round"/><path d="M300 360L344 312" stroke="${shade(m, -0.6)}" stroke-width="5" stroke-linecap="round"/><path d="M300 376L300 418" stroke="#b9342f" stroke-width="2"/><circle cx="300" cy="360" r="6" fill="${shade(m, -0.6)}"/><path d="M236 312C254 288 284 278 312 280L250 376C234 358 230 334 236 312Z" fill="#fff" fill-opacity=".26"/>`;
  },
};

type P = Record<string, unknown> & Paint;
/** Wraps a drawing in the cloth filter and the frame it needs. */
export function garmentSvg(kind: string, p: P) {
  const fab: Fabric = p.fabric ?? "jersey", seed = p.seed ?? 3;
  const fine: Record<Fabric, [string, number, number]> = { jersey: ["1.1 1.1", 0.12, 0.9], knit: ["0.35 0.6", 0.3, 0.7], denim: ["0.9 0.25", 0.34, 0.9], wool: ["0.6 0.6", 0.3, 0.8], leather: ["0.5 0.5", 0.1, 0.55], silk: ["0.9 0.9", 0.03, 1.3], canvas: ["0.9 0.55", 0.24, 0.7], linen: ["0.12 0.95", 0.22, 1.1] };
  const [freq, grain, wrinkle] = fine[fab];
  const isShoe = kind in shoe;
  const draw = isShoe ? (shoe as Record<string, (p: P) => string>)[kind](p) : ((paths as unknown as Record<string, (p: P) => string>)[kind] ?? (things as Record<string, (p: P) => string>)[kind])(p);
  const wideKinds = ["tee", "polo", "shirt", "blouse", "knit", "blazer", "jacket", "nehru", "kurta"];
  const stretch = wideKinds.includes(kind) ? 1.2 : kind === "trousers" ? 1.12 : 1;
  const inner = isShoe ? `<g transform="translate(96 60) scale(1.02)" filter="url(#cloth)">${draw}<rect width="520" height="330" fill="none"/></g><g transform="translate(20 236) scale(1.08)" filter="url(#cloth)">${draw}</g>` : `<g transform="translate(${300 - 300 * stretch} 0) scale(${stretch} 1)" filter="url(#cloth)">${draw}</g>`;
  const rigid = isShoe || ["belt", "sunglasses", "watch", "crossbody", "briefcase"].includes(kind);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${isShoe ? "0 0 600 600" : "0 0 600 720"}" width="${isShoe ? 900 : 900}" height="${isShoe ? 900 : 1080}"><defs>${patternDef(p)}
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter><filter id="softer" x="-100%" y="-50%" width="300%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="cloth" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${["trousers","skirt","dress","tie"].includes(kind) ? "0.011 0.0048" : "0.0085 0.0062"}" numOctaves="3" seed="${seed}" result="n1"/>
<feDiffuseLighting in="n1" surfaceScale="${(rigid ? 8 : 20) * wrinkle}" diffuseConstant="1.2" lighting-color="#fff" result="wr0"><feDistantLight azimuth="232" elevation="58"/></feDiffuseLighting><feColorMatrix in="wr0" type="matrix" values="${".62 0 0 0 .38 ".repeat(3)}0 0 0 0 1" result="wr"/>
<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed + 4}" result="n2"/>
<feColorMatrix in="n2" type="matrix" values="${`${grain * 1.35} 0 0 0 ${1 - grain * 0.68} `.repeat(3)} 0 0 0 0 1" result="gr"/>
<feBlend in="SourceGraphic" in2="wr" mode="multiply" result="a"/><feBlend in="a" in2="gr" mode="multiply" result="b"/>
<feGaussianBlur in="SourceAlpha" stdDeviation="13" result="bl"/><feOffset in="bl" dx="-7" dy="-9" result="of"/>
<feComposite in="SourceAlpha" in2="of" operator="out" result="rim"/><feFlood flood-color="#06070a" flood-opacity=".62"/><feComposite in2="rim" operator="in" result="rimc"/>
<feOffset in="bl" dx="7" dy="8" result="of2"/><feComposite in="SourceAlpha" in2="of2" operator="out" result="hi"/><feFlood flood-color="#fff" flood-opacity=".3"/><feComposite in2="hi" operator="in" result="hic"/>
<feMerge result="m"><feMergeNode in="b"/><feMergeNode in="rimc"/><feMergeNode in="hic"/></feMerge><feComposite in="m" in2="SourceAlpha" operator="in"/></filter></defs>${inner}</svg>`;
}
export const KINDS = [...Object.keys(paths), ...Object.keys(shoe), ...Object.keys(things)];
