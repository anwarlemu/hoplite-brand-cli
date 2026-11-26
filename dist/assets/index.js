import { createRequire as __ds_require } from 'node:module'; const require = __ds_require(import.meta.url);

// dist/assets/canvas.js
import { readFileSync as readFileSync2 } from "node:fs";
import { createCanvas as createCanvas2, GlobalFonts } from "@napi-rs/canvas";

// dist/lib/brand.js
import { readFileSync } from "node:fs";

// dist/lib/paths.js
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var PKG_ROOT = (() => {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(dir, "brand", "brand.json")) && dirname(dir) !== dir)
    dir = dirname(dir);
  return dir;
})();
var pkgPath = (...parts) => join(PKG_ROOT, ...parts);

// dist/lib/brand.js
var tokenFile;
function tokens() {
  tokenFile ??= JSON.parse(readFileSync(pkgPath("build", "tokens.json"), "utf8"));
  return tokenFile;
}
function colorHex(name, theme = "site") {
  const t = tokens();
  const table = theme === "site" ? t.site : theme === "site-dark" ? t.siteDark ?? t.site : theme === "product" ? t.product : { ...t.product, ...t.dark };
  const raw = table[`--ds-color-${name}`];
  if (!raw)
    return void 0;
  if (raw.startsWith("#"))
    return raw.toUpperCase();
  const rgb = raw.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[/,]\s*([\d.]+))?/);
  if (!rgb)
    return void 0;
  const hex = [rgb[1], rgb[2], rgb[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("").toUpperCase();
  return rgb[4] === void 0 ? `#${hex}` : `#${hex}${Math.round(Number(rgb[4]) * 255).toString(16).padStart(2, "0").toUpperCase()}`;
}

// dist/assets/png.js
import { deflateSync } from "node:zlib";
var CRC = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++)
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let c = 4294967295;
  for (let i = 0; i < buf.length; i++)
    c = CRC[(c ^ buf[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(pixels, width, height, channels = 4, dpi) {
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++)
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr)];
  if (dpi) {
    const phys = Buffer.alloc(9);
    const ppm = Math.round(dpi / 0.0254);
    phys.writeUInt32BE(ppm, 0);
    phys.writeUInt32BE(ppm, 4);
    phys[8] = 1;
    parts.push(chunk("pHYs", phys));
  }
  parts.push(chunk("IDAT", deflateSync(raw, { level: 6 })), chunk("IEND", Buffer.alloc(0)));
  return Buffer.concat(parts);
}

// dist/assets/svg.js
import { createCanvas, SvgExportFlag } from "@napi-rs/canvas";
var r2 = (n) => {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? "0" : String(v);
};
var IDENTITY = [1, 0, 0, 1, 0, 0];
function paint(c) {
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+))?\s*\)$/.exec(c);
  if (!m)
    return [c, 1];
  const hex = `#${[m[1], m[2], m[3]].map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  return [hex, m[4] === void 0 ? 1 : Number(m[4])];
}
var SvgRecorder = class {
  width;
  height;
  style = { fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, lineCap: "butt", lineJoin: "miter", globalAlpha: 1, dash: [], lineDashOffset: 0, font: "10px sans-serif", letterSpacing: "0px", textAlign: "left", textBaseline: "alphabetic", m: IDENTITY };
  stack = [];
  d = "";
  out = [];
  defs = [];
  ids = 0;
  probe = createCanvas(8, 8).getContext("2d");
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }
  get fillStyle() {
    return this.style.fillStyle;
  }
  set fillStyle(v) {
    this.style.fillStyle = v;
  }
  get strokeStyle() {
    return this.style.strokeStyle;
  }
  set strokeStyle(v) {
    this.style.strokeStyle = v;
  }
  get lineWidth() {
    return this.style.lineWidth;
  }
  set lineWidth(v) {
    this.style.lineWidth = v;
  }
  get lineCap() {
    return this.style.lineCap;
  }
  set lineCap(v) {
    this.style.lineCap = v;
  }
  get lineJoin() {
    return this.style.lineJoin;
  }
  set lineJoin(v) {
    this.style.lineJoin = v;
  }
  get globalAlpha() {
    return this.style.globalAlpha;
  }
  set globalAlpha(v) {
    this.style.globalAlpha = v;
  }
  get lineDashOffset() {
    return this.style.lineDashOffset;
  }
  set lineDashOffset(v) {
    this.style.lineDashOffset = v;
  }
  get font() {
    return this.style.font;
  }
  set font(v) {
    this.style.font = v;
  }
  get letterSpacing() {
    return this.style.letterSpacing;
  }
  set letterSpacing(v) {
    this.style.letterSpacing = v;
  }
  get textAlign() {
    return this.style.textAlign;
  }
  set textAlign(v) {
    this.style.textAlign = v;
  }
  get textBaseline() {
    return this.style.textBaseline;
  }
  set textBaseline(v) {
    this.style.textBaseline = v;
  }
  imageSmoothingQuality = "high";
  setLineDash(d) {
    this.style.dash = [...d];
  }
  save() {
    this.stack.push({ ...this.style, dash: [...this.style.dash] });
  }
  restore() {
    this.style = this.stack.pop() ?? this.style;
  }
  translate(x, y) {
    this.by([1, 0, 0, 1, x, y]);
  }
  scale(x, y) {
    this.by([x, 0, 0, y, 0, 0]);
  }
  by([a, b, c, d, e, f]) {
    const [A, B, C, D, E, F] = this.style.m;
    this.style.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
  }
  beginPath() {
    this.d = "";
  }
  moveTo(x, y) {
    this.d += `M${r2(x)} ${r2(y)}`;
  }
  lineTo(x, y) {
    this.d += `L${r2(x)} ${r2(y)}`;
  }
  closePath() {
    this.d += "Z";
  }
  rect(x, y, w, h) {
    this.d += `M${r2(x)} ${r2(y)}h${r2(w)}v${r2(h)}h${r2(-w)}Z`;
  }
  arc(cx, cy, r, a0, a1) {
    if (Math.abs(a1 - a0) >= Math.PI * 2 - 1e-9) {
      this.d += `M${r2(cx + r)} ${r2(cy)}A${r2(r)} ${r2(r)} 0 1 1 ${r2(cx - r)} ${r2(cy)}A${r2(r)} ${r2(r)} 0 1 1 ${r2(cx + r)} ${r2(cy)}`;
      return;
    }
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    this.d += `${this.d ? "L" : "M"}${r2(x0)} ${r2(y0)}A${r2(r)} ${r2(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}`;
  }
  clip() {
    const id = `clip${++this.ids}`;
    this.defs.push(`<clipPath id="${id}"><path d="${this.d}"${this.transform()}/></clipPath>`);
    this.style.clip = id;
    this.d = "";
  }
  createLinearGradient(x0, y0, x1, y1) {
    const id = `fade${++this.ids}`;
    const stops = [];
    const at = this.defs.length;
    const write2 = () => this.defs[at] = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r2(x0)}" y1="${r2(y0)}" x2="${r2(x1)}" y2="${r2(y1)}">${stops.join("")}</linearGradient>`;
    this.defs.push("");
    write2();
    return {
      id,
      addColorStop(offset, color) {
        const [c, a] = paint(color);
        stops.push(`<stop offset="${offset}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`);
        write2();
      }
    };
  }
  /** Fades out what is drawn so far over a box (a mask): where the gradient is whole, the drawing is gone. */
  erase(r, g) {
    const id = `mask${++this.ids}`;
    this.defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${this.width}" height="${this.height}"><rect width="${this.width}" height="${this.height}" fill="#FFFFFF"/><rect x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.w)}" height="${r2(r.h)}" fill="url(#${g.id})"/></mask>`);
    this.out = [`<g mask="url(#${id})">
${this.out.join("\n")}
</g>`];
  }
  fillRect(x, y, w, h) {
    this.put(`<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"${this.fillAttrs()}`);
  }
  /** Fills the current path, or a Path2D. */
  fill(a, b) {
    const rule = typeof a === "string" ? a : b;
    const d = a && typeof a !== "string" ? a.toSVGString() : this.d;
    if (d)
      this.put(`<path d="${d}"${rule === "evenodd" ? ' fill-rule="evenodd"' : ""}${this.fillAttrs()}`);
  }
  stroke() {
    if (!this.d)
      return;
    const [c, a] = paint(this.style.strokeStyle);
    const s = this.style;
    const dash = s.dash.length ? ` stroke-dasharray="${s.dash.map(r2).join(" ")}"${s.lineDashOffset ? ` stroke-dashoffset="${r2(s.lineDashOffset)}"` : ""}` : "";
    this.put(`<path d="${this.d}" fill="none" stroke="${c}" stroke-width="${r2(s.lineWidth)}"${s.lineCap !== "butt" ? ` stroke-linecap="${s.lineCap}"` : ""}${s.lineJoin !== "miter" ? ` stroke-linejoin="${s.lineJoin}"` : ""}${dash}${this.op(a)}`);
  }
  strokeRect(x, y, w, h) {
    this.beginPath();
    this.rect(x, y, w, h);
    this.stroke();
  }
  measureText(text) {
    this.probe.font = this.style.font;
    this.probe.letterSpacing = this.style.letterSpacing;
    return this.probe.measureText(text);
  }
  /** Text as outlines, drawn by Skia at the same place. */
  fillText(text, x, y) {
    if (!text.trim())
      return;
    const w = this.measureText(text).width;
    const size = Number(/([\d.]+)px/.exec(this.style.font)?.[1] ?? 10);
    const cv = createCanvas(Math.ceil(w * 2 + size * 4), Math.ceil(size * 4), SvgExportFlag.ConvertTextToPaths);
    const c = cv.getContext("2d");
    c.font = this.style.font;
    c.letterSpacing = this.style.letterSpacing;
    c.textAlign = this.style.textAlign;
    c.textBaseline = this.style.textBaseline;
    const ox = w + size * 2;
    const oy = size * 2;
    c.fillText(text, ox, oy);
    const d = [...cv.getContent().toString("utf8").matchAll(/ d="([^"]*)"/g)].map((m) => shift(m[1], x - ox, y - oy)).join("");
    if (d)
      this.put(`<path d="${d}"${this.fillAttrs()}`);
  }
  drawImage(img, x, y, w, h) {
    const px = img.getContext("2d").getImageData(0, 0, img.width, img.height);
    const png = encodePng(Buffer.from(px.data.buffer, px.data.byteOffset, px.data.byteLength), img.width, img.height, 4);
    this.put(`<image x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" preserveAspectRatio="none" href="data:image/png;base64,${png.toString("base64")}"${this.op(1)}`);
  }
  fillAttrs() {
    const f = this.style.fillStyle;
    if (typeof f !== "string")
      return ` fill="url(#${f.id})"${this.op(1)}`;
    const [c, a] = paint(f);
    return ` fill="${c}"${this.op(a)}`;
  }
  transform() {
    const m = this.style.m;
    return m.every((v, i) => v === IDENTITY[i]) ? "" : ` transform="matrix(${m.map((v) => String(Math.round(v * 1e5) / 1e5)).join(" ")})"`;
  }
  put(open) {
    const el = `${open}${this.transform()}/>`;
    this.out.push(this.style.clip ? `<g clip-path="url(#${this.style.clip})">${el}</g>` : el);
  }
  op(a) {
    const o = a * this.style.globalAlpha;
    return o < 0.999 ? ` opacity="${Math.round(o * 1e3) / 1e3}"` : "";
  }
  toString(physical) {
    const root = physical ? `width="${physical.widthIn}in" height="${physical.heightIn}in"` : `width="${this.width}" height="${this.height}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" ${root} viewBox="0 0 ${this.width} ${this.height}">
${this.defs.length ? `<defs>${this.defs.join("")}</defs>
` : ""}${this.out.join("\n")}
</svg>
`;
  }
  /** The recorder typed as a canvas context for the drawing functions (only the calls above are used). */
  get ctx() {
    return this;
  }
};
function shift(d, dx, dy) {
  return (d.match(/[A-Za-z][^A-Za-z]*/g) ?? []).map((seg) => {
    const cmd = seg[0];
    const nums = (seg.slice(1).match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []).map(Number);
    return cmd + nums.map((n, i) => r2(cmd === "H" ? n + dx : cmd === "V" ? n + dy : n + (i % 2 ? dy : dx))).join(" ");
  }).join("");
}

// dist/assets/canvas.js
var fonts;
function brandFonts() {
  if (fonts)
    return fonts;
  const doc6 = JSON.parse(readFileSync2(pkgPath("brand", "fonts", "fonts.json"), "utf8"));
  for (const face of [doc6.display, doc6.mono])
    for (const file of Object.values(face.files))
      GlobalFonts.registerFromPath(pkgPath("brand", "fonts", file), face.family);
  fonts = { display: `"${doc6.display.family}"`, mono: `"${doc6.mono.family}"` };
  return fonts;
}
function surface(width, height, opts = {}) {
  brandFonts();
  const scale = opts.scale ?? 1;
  const pw = Math.max(1, Math.round(width * scale));
  const ph = Math.max(1, Math.round(height * scale));
  if (opts.svg) {
    const rec = new SvgRecorder(pw, ph);
    return { canvas: { width: pw, height: ph }, ctx: rec.ctx, rec, width, height, scale, svg: true };
  }
  const canvas = createCanvas2(pw, ph);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return { canvas, ctx, width, height, scale, svg: false };
}
function scratch(width, height) {
  brandFonts();
  const canvas = createCanvas2(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
  return { canvas, ctx: canvas.getContext("2d") };
}
function pixelsOf(s) {
  const { width, height } = s.canvas;
  const img = s.canvas.getContext("2d").getImageData(0, 0, width, height);
  return { data: Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), width, height };
}
function toPng(s, opts = {}) {
  if (s.svg)
    throw new Error("This surface records SVG; draw again on a raster surface for PNG.");
  const px = pixelsOf(s);
  if (!opts.opaque)
    return encodePng(px.data, px.width, px.height, 4, opts.dpi);
  const rgb = Buffer.alloc(px.width * px.height * 3);
  for (let i = 0, j = 0; i < px.data.length; i += 4, j += 3) {
    rgb[j] = px.data[i];
    rgb[j + 1] = px.data[i + 1];
    rgb[j + 2] = px.data[i + 2];
  }
  return encodePng(rgb, px.width, px.height, 3, opts.dpi);
}
function toLossy(s, format) {
  if (s.svg)
    throw new Error("This surface records SVG; draw again on a raster surface.");
  return format === "jpg" ? s.canvas.toBuffer("image/jpeg", 92) : s.canvas.toBuffer("image/webp", 92);
}
function toRgb(s) {
  const px = pixelsOf(s);
  const rgb = Buffer.alloc(px.data.length / 4 * 3);
  for (let i = 0, j = 0; i < px.data.length; i += 4, j += 3) {
    rgb[j] = px.data[i];
    rgb[j + 1] = px.data[i + 1];
    rgb[j + 2] = px.data[i + 2];
  }
  return { rgb, width: px.width, height: px.height };
}
function toRgba(s) {
  const px = pixelsOf(s);
  const alpha = Buffer.alloc(px.data.length / 4);
  for (let i = 0; i < alpha.length; i++)
    alpha[i] = px.data[i * 4 + 3];
  return { ...toRgb(s), alpha: alpha.every((a) => a === 255) ? void 0 : alpha };
}
function toSvg(s, physical) {
  if (!s.rec)
    throw new Error("This surface holds pixels; draw again with { svg: true } for SVG.");
  return s.rec.toString(physical);
}
function tokenColor(name, theme = "light") {
  if (/^#[0-9a-f]{3,8}$/i.test(name) || /^rgba?\(/.test(name))
    return name;
  const hex = colorHex(name.replace(/^--ds-color-/, ""), theme === "dark" ? "site-dark" : "site");
  if (!hex)
    throw new Error(`Unknown color token \`${name}\`.`);
  if (hex.length === 9) {
    const n = (i) => Number.parseInt(hex.slice(i, i + 2), 16);
    return `rgba(${n(1)}, ${n(3)}, ${n(5)}, ${Math.round(n(7) / 255 * 1e3) / 1e3})`;
  }
  return hex;
}
function tokenAlpha(name, alpha, theme = "light") {
  const c = tokenColor(name, theme);
  const m = /^#([0-9a-f]{6})/i.exec(c);
  if (!m)
    return c;
  const n = Number.parseInt(m[1], 16);
  return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${Math.round(alpha * 1e3) / 1e3})`;
}

// dist/assets/scene.js
var CUT = "cut";
function mulberry(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function stroke(ctx, style, u, color, alpha = 1, march = 0) {
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineCap = style === "dots" ? "round" : "butt";
  ctx.lineJoin = "round";
  const period = style === "dots" ? 5.2 : style === "dash" ? 12.5 : style === "long" ? 21 : 0;
  ctx.lineDashOffset = -march * period * u;
  if (style === "dots") {
    ctx.lineWidth = Math.max(0.8, 1.7 * u);
    ctx.setLineDash([0.01, 5.2 * u]);
  } else if (style === "dash") {
    ctx.lineWidth = Math.max(0.6, 1.25 * u);
    ctx.setLineDash([7 * u, 5.5 * u]);
  } else if (style === "long") {
    ctx.lineWidth = Math.max(0.6, 1.25 * u);
    ctx.setLineDash([13 * u, 8 * u]);
  } else {
    ctx.lineWidth = Math.max(0.5, 0.9 * u);
    ctx.setLineDash([]);
    ctx.globalAlpha = alpha * 0.8;
  }
}
var add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
function nodeIn(ctx, c, e1, e2, r, to, fill, hole, turn = 0) {
  const ring = (k) => Array.from({ length: 6 }, (_, i) => {
    const a = i * Math.PI / 3 + turn;
    return to(add(c, add(mul(e1, Math.cos(a) * r * k), mul(e2, Math.sin(a) * r * k))));
  });
  const path = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
  };
  ctx.save();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (const pts of [ring(1), ring(0.42)]) {
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
  }
  ctx.fillStyle = fill;
  ctx.fill("evenodd");
  if (hole !== CUT) {
    path(ring(0.42));
    ctx.fillStyle = hole;
    ctx.fill();
  }
  ctx.restore();
}
function drawNode(ctx, x, y, r, fill, hole, turn = 0) {
  nodeIn(ctx, [x, y, 0], [1, 0, 0], [0, 1, 0], r, (p) => [p[0], p[1]], fill, hole, turn);
}
function hexPill(ctx, x, y, w, h) {
  const p = Math.min(h * 0.5, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + p, y);
  ctx.lineTo(x + w - p, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w - p, y + h);
  ctx.lineTo(x + p, y + h);
  ctx.lineTo(x, y + h / 2);
  ctx.closePath();
}
var overlaps = (x, y, pad, avoid) => avoid.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad);
function drawGlobe(ctx, o, u, bounds, line, node, hole, avoid, motion = {}) {
  const rnd = mulberry(o.seed);
  const e = o.tilt * Math.PI / 180;
  const ce = Math.cos(e);
  const se = Math.sin(e);
  const march = motion.march ?? 0;
  const view = (p) => {
    const y = p[1] * ce - p[2] * se;
    const z = p[1] * se + p[2] * ce;
    return { x: o.cx + p[0] * o.r, y: o.cy - z * o.r, depth: -y };
  };
  const to = (p) => {
    const v = view(p);
    return [v.x, v.y];
  };
  const styles = ["dots", "dash", "long", "dots", "dash"];
  const pick2 = (a) => a[Math.floor(rnd() * a.length)];
  const circles = [];
  const nm = 3 + Math.floor(rnd() * 2);
  const lon0 = rnd() * Math.PI;
  for (let i = 0; i < nm; i++) {
    const lon = lon0 + i / nm * Math.PI + (rnd() - 0.5) * 0.35;
    const c = Math.cos(lon);
    const s2 = Math.sin(lon);
    circles.push({ pts: (t) => [Math.cos(t) * c, Math.cos(t) * s2, Math.sin(t)], style: pick2(styles), alpha: 0.9 });
  }
  const np = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < np; i++) {
    const lat = (0.15 + rnd() * 0.45) * (Math.PI / 2);
    circles.push({ pts: (t) => [Math.cos(lat) * Math.cos(t), Math.cos(lat) * Math.sin(t), Math.sin(lat)], style: pick2(styles), alpha: 0.85 });
  }
  const ax = norm([rnd() - 0.5, rnd() - 0.5, 0.6 + rnd()]);
  const b1 = norm(cross(ax, [0, 0, 1]));
  const b2 = cross(ax, b1);
  const tip = 0.5 + rnd() * 0.6;
  const g1 = norm(add(mul(b1, Math.cos(tip)), mul(ax, Math.sin(tip))));
  circles.push({ pts: (t) => add(mul(g1, Math.cos(t)), mul(b2, Math.sin(t))), style: "long", alpha: 0.9 });
  if (o.ring) {
    const lat = 0.62 * (Math.PI / 2);
    circles.push({ pts: (t) => [Math.cos(lat) * Math.cos(t), Math.cos(lat) * Math.sin(t), Math.sin(lat)], style: "solid", alpha: 0.85 });
  }
  ctx.save();
  stroke(ctx, "dots", u, line, 0.9, march);
  ctx.beginPath();
  ctx.arc(o.cx, o.cy, o.r * 1.035, 0, Math.PI * 2);
  ctx.stroke();
  stroke(ctx, "long", u, line, 0.9, march);
  ctx.beginPath();
  ctx.arc(o.cx, o.cy, o.r, 0, Math.PI * 2);
  ctx.stroke();
  const N = 420;
  for (const c of circles) {
    stroke(ctx, c.style, u, line, c.alpha, march);
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= N; i++) {
      const v = view(c.pts(i / N * Math.PI * 2));
      if (v.depth < -0.02) {
        pen = false;
        continue;
      }
      if (pen)
        ctx.lineTo(v.x, v.y);
      else
        ctx.moveTo(v.x, v.y);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.globalAlpha = 1;
  o.fade?.();
  const s = o.nodeSize * u / o.r;
  const placed = [];
  const room = o.nodeSize * u * 5;
  const lay2 = (p, along, scale = 1) => {
    const n = norm(p);
    const e1 = norm(along);
    const e2 = norm(cross(n, e1));
    nodeIn(ctx, p, e1, e2, s * scale, to, node, hole, motion.turn ?? 0);
  };
  if (o.pole) {
    const v = view([0, 0, 1]);
    if (v.depth > 0 && v.y < bounds.y + bounds.h - o.nodeSize * u * 1.5) {
      lay2([0, 0, 1], [1, 0, 0], 1.45);
      placed.push([v.x, v.y]);
    }
  }
  let tries = 0;
  while (placed.length < o.nodes + (o.pole ? 1 : 0) && tries++ < 600) {
    const c = circles[Math.floor(rnd() * circles.length)];
    const t = rnd() * Math.PI * 2;
    const p = c.pts(t);
    const v = view(p);
    if (v.depth < 0.22)
      continue;
    const pad = o.nodeSize * u * 2;
    if (v.x < bounds.x + pad || v.x > bounds.x + bounds.w - pad || v.y < bounds.y + pad || v.y > bounds.y + bounds.h - pad)
      continue;
    if (overlaps(v.x, v.y, pad * 1.5, avoid))
      continue;
    if (placed.some(([x, y]) => Math.hypot(x - v.x, y - v.y) < room))
      continue;
    const q = c.pts(t + 1e-3);
    lay2(p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
    placed.push([v.x, v.y]);
  }
  ctx.restore();
}
function drawCube(ctx, o, u, bounds, line, node, hole, avoid, motion = {}) {
  const rnd = mulberry(o.seed);
  const c30 = Math.cos(Math.PI / 6);
  const s30 = 0.5;
  const march = motion.march ?? 0;
  const to = (p) => [o.x + (p[0] - p[1]) * c30 * o.size, o.y - (p[0] + p[1]) * s30 * o.size - p[2] * o.size];
  const seg = (a, b, style, alpha = 0.9) => {
    stroke(ctx, style, u, line, alpha, march);
    const [x1, y1] = to(a);
    const [x2, y2] = to(b);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const cells = 2 + Math.floor(rnd() * 2);
  ctx.save();
  const g = 0.14;
  const G = [[-g, -g, -g], [1 + g, -g, -g], [-g, 1 + g, -g], [1 + g, 1 + g, -g], [-g, -g, 1 + g], [1 + g, -g, 1 + g], [-g, 1 + g, 1 + g], [1 + g, 1 + g, 1 + g]];
  for (const [a, b] of [[4, 5], [4, 6], [5, 7], [6, 7], [1, 5], [2, 6], [0, 1], [0, 2], [0, 4]])
    seg(G[a], G[b], "dots", 0.75);
  for (const b of [[1, 1, 1], [0, 1, 0], [1, 0, 0]])
    seg([1, 1, 0], b, "dots", 0.55);
  const kinds = ["solid", "dots", "dash", "solid"];
  const pick2 = () => kinds[Math.floor(rnd() * kinds.length)];
  const lines = [];
  for (let i = 1; i < cells; i++) {
    const t = i / cells;
    lines.push({ a: [0, t, 0], b: [0, t, 1], face: 0 });
    lines.push({ a: [0, 0, t], b: [0, 1, t], face: 0 });
    lines.push({ a: [t, 0, 0], b: [t, 0, 1], face: 1 });
    lines.push({ a: [0, 0, t], b: [1, 0, t], face: 1 });
    lines.push({ a: [t, 0, 1], b: [t, 1, 1], face: 2 });
    lines.push({ a: [0, t, 1], b: [1, t, 1], face: 2 });
  }
  for (const l of lines)
    seg(l.a, l.b, pick2(), 0.85);
  const E = [
    [[0, 0, 1], [1, 0, 1]],
    [[0, 0, 1], [0, 1, 1]],
    [[1, 0, 1], [1, 1, 1]],
    [[0, 1, 1], [1, 1, 1]],
    [[1, 0, 0], [1, 0, 1]],
    [[0, 1, 0], [0, 1, 1]],
    [[0, 0, 0], [1, 0, 0]],
    [[0, 0, 0], [0, 1, 0]]
  ];
  for (const [a, b] of E)
    seg(a, b, "long", 0.95);
  seg([0, 0, 0], [0, 0, 1], "solid", 1);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.globalAlpha = 1;
  const placed = [];
  const r = o.nodeSize * u / o.size;
  const room = o.nodeSize * u * 5;
  let tries = 0;
  while (placed.length < o.nodes && tries++ < 400) {
    const l = lines[Math.floor(rnd() * lines.length)];
    const t = 0.2 + rnd() * 0.6;
    const p = add(l.a, mul(add(l.b, mul(l.a, -1)), t));
    const [px, py] = to(p);
    const pad = o.nodeSize * u * 2;
    if (px < bounds.x + pad || px > bounds.x + bounds.w - pad || py < bounds.y + pad || py > bounds.y + bounds.h - pad)
      continue;
    if (overlaps(px, py, pad * 1.5, avoid))
      continue;
    if (placed.some(([x, y]) => Math.hypot(x - px, y - py) < room))
      continue;
    const along = norm(add(l.b, mul(l.a, -1)));
    const facing = l.face === 0 ? [1, 0, 0] : l.face === 1 ? [0, 1, 0] : [0, 0, 1];
    nodeIn(ctx, p, along, norm(cross(facing, along)), r, to, node, hole, motion.turn ?? 0);
    placed.push([px, py]);
  }
  ctx.restore();
}
function drawBar(ctx, x, by, w, progress, fs, ink, red, hole, motion = {}) {
  const p = Math.max(0, Math.min(100, progress)) / 100;
  ctx.save();
  const lw = Math.max(1, fs * 0.083);
  const tick = fs * 1.15;
  const r = fs * 0.95;
  const nx = x + r + (w - 2 * r) * p;
  ctx.fillStyle = red;
  ctx.fillRect(x, by - tick / 2, lw, tick);
  ctx.fillRect(x + w - lw, by - tick / 2, lw, tick);
  ctx.fillRect(x, by - lw / 2, nx - x, lw);
  if (nx + r * 1.4 < x + w - lw * 3) {
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = lw * 0.8;
    ctx.setLineDash([fs * 0.353, fs * 0.265]);
    ctx.lineDashOffset = -(motion.march ?? 0) * fs * 0.618;
    ctx.beginPath();
    ctx.moveTo(nx + r * 1.4, by);
    ctx.lineTo(x + w - lw * 3, by);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.globalAlpha = 1;
  drawNode(ctx, nx, by, r, red, hole, motion.turn ?? 0);
  ctx.restore();
  return { x, y: by - r, w, h: r * 2 };
}
function drawLoader(ctx, x, y, w, progress, label, percent, mono, ink, red, hole, motion = {}) {
  const fs = Math.max(10, w * 0.034);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.9;
  ctx.font = `400 ${fs}px ${mono}`;
  ctx.textBaseline = "alphabetic";
  if (label) {
    ctx.letterSpacing = `${fs * 0.55}px`;
    ctx.textAlign = "left";
    ctx.fillText(label.toUpperCase(), x, y);
  }
  if (percent) {
    ctx.letterSpacing = `${fs * 0.08}px`;
    ctx.textAlign = "right";
    ctx.fillText(percent, x + w, y);
  }
  ctx.textAlign = "left";
  ctx.letterSpacing = "0px";
  ctx.restore();
  drawBar(ctx, x, y + fs * 3.2, w, progress, fs, ink, red, hole, motion);
  return { x, y: y - fs, w, h: fs * 4.8 };
}
var grainTile;
function drawGrain(ctx, amount, dark, scale = 1) {
  if (amount <= 0)
    return;
  if (!grainTile || grainTile.dark !== dark) {
    const N = 192;
    const { canvas, ctx: o } = scratch(N, N);
    const im = o.createImageData(N, N);
    const rnd = mulberry(7);
    for (let i = 0; i < N * N; i++) {
      const v = rnd();
      const a = rnd() < 0.55 ? Math.round(v * 255) : 0;
      im.data[i * 4] = dark ? 255 : 0;
      im.data[i * 4 + 1] = dark ? 255 : 0;
      im.data[i * 4 + 2] = dark ? 255 : 0;
      im.data[i * 4 + 3] = a;
    }
    o.putImageData(im, 0, 0);
    grainTile = { canvas, dark };
  }
  const pat = ctx.createPattern(grainTile.canvas, "repeat");
  if (!pat)
    return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = amount / 100 * (dark ? 0.09 : 0.03);
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, ctx.canvas.width / 1, ctx.canvas.height / 1);
  ctx.restore();
  void scale;
}
function drawRules(ctx, u, W, H, at, color, march = 0) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = Math.max(0.6, 1.1 * u);
  ctx.setLineDash([9 * u, 7 * u]);
  ctx.lineDashOffset = -march * 16 * u;
  ctx.beginPath();
  if (at.top !== void 0) {
    ctx.moveTo(0, at.top);
    ctx.lineTo(W, at.top);
  }
  if (at.bottom !== void 0) {
    ctx.moveTo(at.left ?? 0, at.bottom);
    ctx.lineTo(W, at.bottom);
  }
  if (at.left !== void 0) {
    ctx.moveTo(at.left, 0);
    ctx.lineTo(at.left, H);
  }
  ctx.stroke();
  ctx.restore();
}
function drawCorners(ctx, r, len, width, color) {
  ctx.save();
  ctx.fillStyle = color;
  for (const [x, y, dx, dy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) {
    ctx.fillRect(dx > 0 ? x : x - len, dy > 0 ? y : y - width, len, width);
    ctx.fillRect(dx > 0 ? x : x - width, dy > 0 ? y : y - len, width, len);
  }
  ctx.restore();
}
function drawFade(ctx, r, toward, ground) {
  const cut = ground === CUT;
  const [c0, c1] = cut ? ["rgba(0, 0, 0, 0)", "#000000"] : [clearOf(ground), ground];
  const g = toward === "bottom" ? ctx.createLinearGradient(0, r.y, 0, r.y + r.h) : toward === "top" ? ctx.createLinearGradient(0, r.y + r.h, 0, r.y) : toward === "right" ? ctx.createLinearGradient(r.x, 0, r.x + r.w, 0) : ctx.createLinearGradient(r.x + r.w, 0, r.x, 0);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.save();
  const rec = ctx;
  if (cut && rec.erase)
    rec.erase(r, g);
  else {
    if (cut)
      ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
}
function clearOf(hex) {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, 0)`;
}

// dist/assets/text.js
import { readFileSync as readFileSync3 } from "node:fs";
function setFont(ctx, s) {
  ctx.font = `${s.weight} ${s.size}px ${s.family}`;
  ctx.letterSpacing = `${(s.tracking ?? 0) * s.size}px`;
}
var covered;
function coverage() {
  if (covered)
    return covered;
  covered = /* @__PURE__ */ new Map();
  const doc6 = JSON.parse(readFileSync3(pkgPath("brand", "fonts", "fonts.json"), "utf8"));
  for (const face of [doc6.display, doc6.mono]) {
    const has = Object.values(face.files).map((f) => cmapOf(readFileSync3(pkgPath("brand", "fonts", f))));
    covered.set(`"${face.family}"`, (code) => has.every((h) => h(code)));
  }
  return covered;
}
function cmapOf(b) {
  const tables = b.readUInt16BE(4);
  let cmap = 0;
  for (let i = 0; i < tables; i++)
    if (b.toString("latin1", 12 + i * 16, 16 + i * 16) === "cmap")
      cmap = b.readUInt32BE(12 + i * 16 + 8);
  const ranges = [];
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const at = cmap + b.readUInt32BE(cmap + 4 + i * 8 + 4);
    const format = b.readUInt16BE(at);
    if (format === 4) {
      const n = b.readUInt16BE(at + 6) / 2;
      for (let k = 0; k < n; k++)
        ranges.push([b.readUInt16BE(at + 16 + n * 2 + k * 2), b.readUInt16BE(at + 14 + k * 2)]);
    } else if (format === 12) {
      for (let k = 0; k < b.readUInt32BE(at + 12); k++)
        ranges.push([b.readUInt32BE(at + 16 + k * 12), b.readUInt32BE(at + 20 + k * 12)]);
    }
  }
  return (code) => code !== 65535 && ranges.some(([a, z]) => code >= a && code <= z);
}
function assertCovered(text, style, what) {
  const has = coverage().get(style.family);
  if (!has)
    return;
  const missing = [...new Set([...style.caps ? text.toUpperCase() : text].filter((c) => !/\s/.test(c) && !has(c.codePointAt(0))))];
  if (missing.length)
    throw new Error(`The ${what} has ${missing.length === 1 ? "a character" : "characters"} the brand's ${style.family.replaceAll('"', "")} does not: ${missing.slice(0, 8).join(" ")}. Another typeface would be off brand; write it without ${missing.length === 1 ? "it" : "them"}.`);
}
function wordsOf(text) {
  const STAR = "\0";
  const marked = text.replaceAll("\\*", STAR).replace(/\*(\S(?:[^*\n]*\S)?)\*/g, (_m, p) => `${p}`);
  let hi = false;
  return marked.split("\n").map((para) => para.split(/\s+/).filter(Boolean).map((raw) => {
    const runs = [];
    let cur = "";
    const push = () => {
      if (cur)
        runs.push({ text: cur, hi });
      cur = "";
    };
    for (const ch of raw) {
      if (ch === "" || ch === "") {
        push();
        hi = ch === "";
      } else
        cur += ch === STAR ? "*" : ch;
    }
    push();
    return { runs };
  }).filter((w) => w.runs.length));
}
var plain = (text) => wordsOf(text).map((p) => p.map(wordText).join(" ")).filter(Boolean).join(" ");
var wordText = (w) => w.runs.map((r) => r.text).join("");
function lay(ctx, text, style, measure) {
  setFont(ctx, style);
  const up = (w) => style.caps ? { runs: w.runs.map((r) => ({ ...r, text: r.text.toUpperCase() })) } : w;
  const paras = wordsOf(text).map((p) => p.map(up).map((w) => ({ w, width: ctx.measureText(wordText(w)).width })));
  const space = ctx.measureText(" ").width;
  const wrapAt = (max) => {
    const lines2 = [];
    for (const para of paras) {
      let words = [];
      let widths = [];
      let w = 0;
      const push = (last) => {
        lines2.push({ words, widths, w, last });
        words = [];
        widths = [];
        w = 0;
      };
      for (const item of para) {
        const add2 = words.length ? space + item.width : item.width;
        if (words.length && w + add2 > max + 0.01) {
          push(false);
          w = item.width;
        } else
          w += add2;
        words.push(item.w);
        widths.push(item.width);
      }
      push(true);
    }
    return lines2;
  };
  let lines = wrapAt(measure);
  const overflow = lines.some((l) => l.w > measure + 0.5);
  const loose = style.justify && !lines.every((l) => l.last || l.words.length > 1 && (measure - l.w) / (l.words.length - 1) < space * 0.9);
  if ((style.balance || loose) && lines.length > 1 && !overflow) {
    let lo = measure * 0.4;
    let hi = measure;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const t = wrapAt(mid);
      if (t.length <= lines.length && t.every((l) => l.w <= mid + 0.5))
        hi = mid;
      else
        lo = mid;
    }
    lines = wrapAt(hi);
  }
  const width = Math.max(0, ...lines.map((l) => l.w));
  ctx.letterSpacing = "0px";
  const justified = !!style.justify && !loose && lines.length > 1;
  return { lines, size: style.size, width: justified ? measure : width, height: lines.length * style.size * (style.leading ?? 1.2), measure, style, justified, overflow };
}
var linesText = (l) => l.lines.map((x) => x.words.map(wordText).join(" ")).filter(Boolean);
function baselineIn(ctx, lineTop, size, lh) {
  const m = ctx.measureText("Hg");
  const asc = m.fontBoundingBoxAscent || size * 0.9;
  const desc = m.fontBoundingBoxDescent || size * 0.22;
  return lineTop + (size * lh - (asc + desc)) / 2 + asc;
}
function lineBoxes(l, x, y, width) {
  const s = l.style;
  const lh = s.size * (s.leading ?? 1.2);
  return l.lines.map((line, i) => {
    const w = l.justified && !line.last ? l.measure : line.w;
    const lx = s.align === "center" ? x + (width - w) / 2 : s.align === "right" ? x + width - w : x;
    return { x: lx, y: y + i * lh + (lh - s.size) / 2, w, h: s.size };
  }).filter((r) => r.w > 0);
}
function drawLaid(ctx, l, x, y, width = l.width) {
  const s = l.style;
  const lh = s.size * (s.leading ?? 1.2);
  setFont(ctx, s);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const space = ctx.measureText(" ").width;
  l.lines.forEach((line, i) => {
    const base = baselineIn(ctx, y + i * lh, s.size, s.leading ?? 1.2);
    const gap = l.justified && !line.last ? (l.measure - line.widths.reduce((a, b) => a + b, 0)) / Math.max(1, line.words.length - 1) : space;
    let px = s.align === "center" ? x + (width - line.w) / 2 : s.align === "right" ? x + width - line.w : x;
    line.words.forEach((w, j) => {
      let rx = px;
      for (const run of w.runs) {
        ctx.fillStyle = run.hi && s.accent ? s.accent : s.color ?? "#000000";
        ctx.fillText(run.text, rx, base);
        rx += ctx.measureText(run.text).width;
      }
      px += line.widths[j] + gap;
    });
  });
  ctx.letterSpacing = "0px";
}
function fit(ctx, text, style, max, maxLines = 99, minScale = 0.5, what = "text", maxHeight = Infinity) {
  assertCovered(plain(text), style, what);
  for (let size = style.size; size >= style.size * minScale - 0.01; size -= Math.max(0.5, style.size / 40)) {
    const l = lay(ctx, text, { ...style, size }, max);
    if (l.lines.length <= maxLines && !l.overflow && l.height <= maxHeight)
      return l;
  }
  throw new Error(`The ${what} (${plain(text).length} characters) is too long for this layout: at ${Math.round(style.size * minScale)}px, its smallest readable size, it does not fit ${Math.round(max)}px across${maxLines < 99 ? ` in ${maxLines} line${maxLines === 1 ? "" : "s"}` : ""}. Shorten it.`);
}

// dist/assets/logo.js
import { readFileSync as readFileSync4 } from "node:fs";
import { Path2D } from "@napi-rs/canvas";
var doc;
var logoDoc = () => doc ??= JSON.parse(readFileSync4(pkgPath("brand", "assets", "logo.json"), "utf8"));
var markP;
var wordP;
var markPath = () => markP ??= join2(logoDoc().mark.paths);
var wordPath = () => wordP ??= join2(logoDoc().wordmark.paths);
function join2(paths) {
  const p = new Path2D();
  for (const d of paths)
    p.addPath(new Path2D(d));
  return p;
}
var logoRatio = () => logoDoc().width / logoDoc().height;
var markRatio = () => logoDoc().mark.width / logoDoc().height;
var lockupNames = () => Object.keys(logoDoc().lockups);
function drawLogo(ctx, x, y, h, mark, word) {
  const l = logoDoc();
  const k = h / l.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = mark;
  ctx.fill(markPath(), "evenodd");
  ctx.fillStyle = word;
  ctx.fill(wordPath());
  ctx.restore();
  return l.width * k;
}
function drawMark(ctx, x, y, h, color) {
  const l = logoDoc();
  const k = h / l.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.fill(markPath(), "evenodd");
  ctx.restore();
  return l.mark.width * k;
}
function drawWordmark(ctx, x, y, h, color) {
  const l = logoDoc();
  const k = h / l.height;
  ctx.save();
  ctx.translate(x - l.wordmark.x * k, y);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.fill(wordPath());
  ctx.restore();
  return (l.width - l.wordmark.x) * k;
}

// dist/assets/picture.js
import { createHash } from "node:crypto";
import { readFileSync as readFileSync5 } from "node:fs";
import { isAbsolute, resolve as resolve2 } from "node:path";
import { loadImage } from "@napi-rs/canvas";
var KINDS = [
  ["png", (b) => b.length > 8 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71],
  ["jpeg", (b) => b.length > 3 && b[0] === 255 && b[1] === 216],
  ["webp", (b) => b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP"],
  ["gif", (b) => b.length > 6 && b.toString("ascii", 0, 3) === "GIF"],
  ["svg", (b) => /<svg[\s>]/i.test(b.toString("utf8", 0, Math.min(b.length, 4096)))]
];
function pictureKind(data) {
  return KINDS.find(([, test]) => test(data))?.[0];
}
async function pictureFrom(data, max = 1e3, name = "The picture") {
  const kind = pictureKind(data);
  if (!kind)
    throw new Error(`${name} is not a PNG, JPEG, WebP, GIF or SVG picture.`);
  const cut = kind === "png" && data.lastIndexOf("IEND") < 0 || kind === "jpeg" && data.lastIndexOf(Buffer.from([255, 217])) < 0 || kind === "webp" && data.readUInt32LE(4) + 8 > data.length;
  if (cut)
    throw new Error(`${name} could not be read: the ${kind.toUpperCase()} file is cut short.`);
  let img;
  try {
    img = await loadImage(data);
  } catch {
    throw new Error(`${name} could not be read: the ${kind.toUpperCase()} file is damaged.`);
  }
  const iw = img.width || max;
  const ih = img.height || (img.width ? max : iw);
  const k = Math.min(1, max / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * k));
  const h = Math.max(1, Math.round(ih * k));
  const { canvas, ctx } = scratch(w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  let any = false;
  let holes = 0;
  for (let i = 3; i < px.length; i += 4) {
    if (px[i] > 0)
      any = true;
    if (px[i] < 128)
      holes++;
  }
  if (!any)
    throw new Error(`${name} has nothing in it: it is empty, fully transparent or damaged.`);
  return { canvas, width: w, height: h, clear: holes > px.length / 4 / 200, key: createHash("sha1").update(data).update(String(max)).digest("hex") };
}
async function readPicture(cwd, path, max = 1e3) {
  const abs = isAbsolute(path) ? path : resolve2(cwd, path);
  let data;
  try {
    data = readFileSync5(abs);
  } catch {
    throw new Error(`No picture at ${path}.`);
  }
  return pictureFrom(data, max, path);
}
var fillOf = (p, w, h) => (p.clear ? Math.min : Math.max)(w / p.width, h / p.height);

// dist/assets/og.js
import { readFileSync as readFileSync6 } from "node:fs";

// dist/assets/io.js
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname as dirname2, isAbsolute as isAbsolute2, relative } from "node:path";
var normalize = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}
function suggest(typed, pool, max = 3) {
  const t = normalize(typed);
  return [...new Set(pool)].map((name) => {
    const n = normalize(name);
    return { name, d: n && (n.includes(t) || t.includes(n)) ? Math.abs(n.length - t.length) * 0.3 : distance(t, n) };
  }).filter((s) => s.d <= Math.max(2, t.length * 0.4)).sort((a, b) => a.d - b.d || a.name.length - b.name.length).slice(0, max).map((s) => s.name);
}
function unknown(what, typed, pool) {
  const near = suggest(typed, pool);
  return new Error(`Unknown ${what} \`${typed}\`.${near.length ? ` Did you mean ${near.map((n) => `\`${n}\``).join(" or ")}?` : ""} Choose from: ${pool.join(", ")}.`);
}
function pick(what, typed, pool) {
  const hit = pool.find((p) => p.toLowerCase() === typed.trim().toLowerCase());
  if (!hit)
    throw unknown(what, typed, [...pool]);
  return hit;
}
function num(name, value, min, max, opts = {}) {
  if (value === void 0 || value === null || value === "")
    return void 0;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || opts.integer && !Number.isInteger(n))
    throw new Error(`--${name} takes a ${opts.integer ? "whole " : ""}number, not \`${String(value)}\`.`);
  if (n < min || n > max)
    throw new Error(`--${name} takes ${min} to ${max}, not ${n}.`);
  return n;
}
function write(path, data) {
  mkdirSync(dirname2(path), { recursive: true });
  writeFileSync(path, data);
}
function display(cwd, path) {
  const rel = relative(cwd, path);
  return !rel || rel.startsWith("..") || isAbsolute2(rel) ? path : rel;
}

// dist/assets/og.js
var TEMPLATES = ["globe", "cube", "horizon", "banner", "loader", "logo", "partner"];
var doc2;
var imageDoc = () => doc2 ??= JSON.parse(readFileSync6(pkgPath("brand", "assets", "image.json"), "utf8"));
var themeNames = () => Object.keys(imageDoc().themes);
var clampDim = (n) => Math.round(Math.min(4e3, Math.max(160, n || 0)));
function frameOf(d) {
  const s = imageDoc().sizes[d.size];
  return s ? { w: s.w, h: s.h } : { w: clampDim(d.w), h: clampDim(d.h) };
}
function unitOf(d) {
  const { w, h } = frameOf(d);
  return Math.sqrt(w * h / (1200 * 630));
}
function colorsOf(theme) {
  const t = imageDoc().themes[pick("theme", theme, themeNames())];
  const m = t.mode;
  return { bg: tokenColor(t.bg, m), ink: tokenColor(t.ink, m), muted: tokenColor(t.muted, m), line: tokenAlpha(t.line[0], t.line[1], m), grid: tokenAlpha(t.grid[0], t.grid[1], m), node: tokenColor(t.node, m), dark: m === "dark" };
}

// dist/assets/compose.js
var bottomOf = (r) => r.y + r.h;
var rightOf = (r) => r.x + r.w;
var grow = (r, by) => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });
var meet = (a, b) => a.x < rightOf(b) - 0.01 && rightOf(a) > b.x + 0.01 && a.y < bottomOf(b) - 0.01 && bottomOf(a) > b.y + 0.01;
var union = (rs) => {
  const x = Math.min(...rs.map((r) => r.x));
  const y = Math.min(...rs.map((r) => r.y));
  return { x, y, w: Math.max(...rs.map(rightOf)) - x, h: Math.max(...rs.map(bottomOf)) - y };
};
function safeOf(d) {
  const { w: W, h: H } = frameOf(d);
  const s = imageDoc().sizes[d.size];
  const [t, r, b, l] = s?.safe ?? [0, 0, 0, 0];
  const avoid = [s?.profile, s?.corner].filter((x) => !!x).map(([x, y, w, h]) => ({ x, y, w, h }));
  if (s?.circle) {
    const side = Math.min(W, H) * Math.SQRT1_2;
    return { area: { x: (W - side) / 2, y: (H - side) / 2, w: side, h: side }, avoid, circle: true, approximate: false };
  }
  return { area: { x: l, y: t, w: W - l - r, h: H - t - b }, avoid, circle: false, approximate: /approximate/i.test(s?.note ?? "") };
}
function smallest(d) {
  const { w: W, h: H } = frameOf(d);
  const s = imageDoc().sizes[d.size] ?? {};
  const shown = d.shown ?? s.shown ?? Math.min(W, W / H >= 4 ? Math.max(600, W / 2) : W / H >= 1.2 ? 600 : 400);
  return Math.max(11, 9.5 * W / shown);
}
var logoMin = (W, stageH, mark = false) => Math.min((mark ? logoDoc().markMin : logoDoc().min) * W / 1200, stageH * 0.115);
var logoClear = (h) => logoDoc().clear * h;
var OPTIONAL_LOGO = ["horizon", "banner"];
var CENTERED = ["horizon", "logo", "partner"];
var FOOTLINE = ["horizon", "logo", "partner"];
var CORNERS = ["bottom-right", "top-right", "top-left", "bottom-left"];
function layersOf(layout2, blocks, picture, lead = "headline") {
  const out = [];
  out.push({ id: "logo", can: logoCan(layout2) });
  const foot = (id) => id.startsWith("foot-") || id === "number";
  for (const id of blocks.filter((b) => !foot(b)))
    out.push({ id, can: textCan(layout2, id, lead) });
  if (layout2 !== "plain")
    out.push({ id: layout2 === "loader" ? "loader" : "art", can: artCan(layout2) });
  for (const id of blocks.filter(foot))
    out.push({ id, can: textCan(layout2, id, lead) });
  if (picture && layout2 !== "plain")
    out.push({ id: "picture", can: { move: true, scale: [0.5, 1.2], hide: false } });
  if (!FOOTLINE.includes(layout2))
    out.push({ id: "rules", can: { hide: true } });
  return out;
}
var logoCan = (layout2) => layout2 === "logo" ? { move: true, scale: [0.5, 1.3], anchors: ["top", "top-left", "top-right"] } : layout2 === "partner" ? { move: true, scale: [0.6, 1.5] } : layout2 === "horizon" ? { move: true, scale: [0.8, 2], anchors: ["top", "top-left", "top-right"], hide: true } : { move: true, scale: [0.8, 2], anchors: CORNERS, hide: true };
var stackAnchors = (layout2) => layout2 === "globe" || layout2 === "loader" || layout2 === "plain" ? ["top-left", "top", "top-right"] : layout2 === "cube" ? ["top-left", "left", "bottom-left", "top-right", "right", "bottom-right"] : layout2 === "banner" ? ["right", "left", "top-left", "bottom-left", "top-right", "bottom-right"] : ["top", "top-left", "top-right"];
var LEADS = ["headline", "quote", "stat"];
var textCan = (layout2, id, lead) => {
  if (id === "loader-label")
    return { move: true, hide: true };
  if (id === "partner-name" || id === "progress")
    return {};
  if (id.startsWith("foot-") || id === "number")
    return { move: true, hide: true, scale: [1, 1.6] };
  if (LEADS.includes(id))
    return { move: true, scale: [0.5, 2], align: true, ...id === lead ? { anchors: stackAnchors(layout2) } : {}, hide: id === "headline" };
  return { move: true, scale: [id.startsWith("item-") ? 0.7 : 1, 2], align: id !== "badge", hide: true };
};
var artCan = (layout2) => layout2 === "loader" ? { move: true, scale: [0.7, 1.5] } : layout2 === "cube" || layout2 === "banner" ? { move: true, scale: [0.5, 1.15], anchors: layout2 === "cube" ? ["right", "left"] : ["left", "right"], hide: true } : { move: true, scale: [0.5, 1.5], hide: true };
var KNOWN = /^(logo|art|loader|picture|rules|badge|headline|body|note2|number|foot-left|foot-right|loader-label|progress|partner-name|partner|stat|quote|attribution|item-[1-6])$/;
var TooLong = class extends Error {
};
function compose(d, pics = {}) {
  const base = settle({ ...d, edits: {} }, pics);
  const edits = Object.fromEntries(Object.entries(d.edits ?? {}).filter(([, e]) => Object.keys(e).length));
  if (!Object.keys(edits).length)
    return base.plan;
  const optional = (id) => id === "logo" && !base.plan.logo && OPTIONAL_LOGO.includes(d.layout) && (!!edits.logo?.anchor || edits.logo?.hidden === false);
  if (edits.logo && !base.plan.logo && OPTIONAL_LOGO.includes(d.layout) && !edits.logo.anchor && edits.logo.hidden === void 0)
    throw new Error(`The ${d.template} template draws no lockup of its own; show one first (logo.hidden=false, or logo.anchor: ${logoCan(d.layout).anchors.join(", ")}).`);
  for (const id of Object.keys(edits))
    if (!optional(id) && !base.plan.layers.some((l) => l.id === id)) {
      if (!KNOWN.test(id))
        throw new Error(`This design draws no "${id}" layer. Its layers: ${base.plan.layers.map((l) => l.id).join(", ")}.`);
      delete edits[id];
    }
  if (!Object.keys(edits).length)
    return base.plan;
  for (const [id, e] of Object.entries(edits))
    checkEdit({ id, can: canOf(d.layout, d.lead, base.plan.layers.find((l) => l.id === id) ?? { id, kind: "logo", can: {} }) }, e);
  return settle({ ...d, edits }, pics, base.base).plan;
}
var canOf = (layout2, lead, l) => l.id === "logo" ? logoCan(layout2) : l.kind === "text" ? textCan(layout2, l.id, lead) : l.can;
function checkEdit(l, e) {
  if ((e.dx || e.dy) && !l.can.move)
    throw new Error(`The ${l.id} layer does not move.`);
  if (e.scale !== void 0 && e.scale !== 1) {
    if (!l.can.scale)
      throw new Error(`The ${l.id} layer keeps its size.`);
    if (e.scale < l.can.scale[0] - 1e-6 || e.scale > l.can.scale[1] + 1e-6)
      throw new Error(`${l.id}.scale takes ${l.can.scale[0]} to ${l.can.scale[1]} here, not ${e.scale}.`);
  }
  if (e.anchor && !l.can.anchors?.includes(e.anchor))
    throw new Error(l.can.anchors ? `${l.id}.anchor takes ${l.can.anchors.join(", ")} here, not ${e.anchor}.` : `The ${l.id} layer is not anchored.`);
  if (e.align && !l.can.align)
    throw new Error(`The ${l.id} layer has no alignment.`);
  if (e.hidden && !l.can.hide)
    throw new Error(`The ${l.id} layer cannot be hidden.`);
}
function settle(d, pics, base) {
  const found = search(d, pics, base);
  if (found)
    return found;
  const fixed = Object.entries(d.edits).filter(([, e]) => (e.scale ?? 1) > 1);
  if (base && fixed.length) {
    for (const [id, e] of fixed)
      for (let k = (e.scale ?? 1) - 0.05; k >= 1 - 1e-9; k -= 0.05) {
        const t = search({ ...d, edits: { ...d.edits, [id]: { ...e, scale: k } } }, pics, base);
        if (t && k > 1 + 1e-6)
          return { ...t, plan: { ...t.plan, notes: [`the ${id} grew ${Math.round((k - 1) * 100)}%, the most that fits here, not ${Math.round(((e.scale ?? 1) - 1) * 100)}%`] } };
        if (t)
          throw new TooLong(`${id}.scale ${e.scale} does not fit here with everything else whole; it is as large as it can be.`);
      }
    throw new TooLong(`${fixed.map(([id, e]) => `${id}.scale ${e.scale}`).join(" and ")} does not fit here with everything else whole.`);
  }
  const texts = d.blocks.filter((b) => b.text.trim());
  const longest = texts.reduce((a, b) => plain(b.text).length * b.min > plain(a.text).length * a.min ? b : a, texts[0]);
  if (!longest)
    throw new TooLong("This design does not fit its size.");
  const where = `${d.template} at ${d.size === "custom" ? `${d.w} by ${d.h}` : d.size}`;
  for (const b of [longest, ...texts.filter((x) => x !== longest)]) {
    const words = plain(b.text).split(" ");
    const tryWith = (n) => !!search({ ...d, blocks: d.blocks.map((x) => x === b ? { ...x, text: words.slice(0, n).join(" ") } : x) }, pics, base);
    if (words.length < 2 || !tryWith(1))
      continue;
    let lo = 1;
    let hi = words.length;
    while (hi - lo > 1) {
      const mid = lo + hi >> 1;
      if (tryWith(mid))
        lo = mid;
      else
        hi = mid;
    }
    throw new TooLong(`The ${b.id} is too long for ${where}: ${words.join(" ").length} characters, and about ${words.slice(0, lo).join(" ").length} fit with the rest. Shorten it${texts.length > 1 ? `, drop ${texts.filter((x) => x !== b).map((x) => x.id).join(" or ")}` : ""}, or use a larger size.`);
  }
  for (const b of [...texts].reverse())
    if (texts.length > 1 && search({ ...d, blocks: d.blocks.filter((x) => x !== b) }, pics, base))
      throw new TooLong(`The copy is too long for ${where}: without the ${b.id} the rest fits. Drop it, shorten it or use a larger size.`);
  const widest = texts.flatMap((b) => plain(b.text).split(" ").map((w) => ({ w, b }))).reduce((a, x) => x.w.length * x.b.min > a.w.length * a.b.min ? x : a);
  throw new TooLong(`The ${widest.b.id} does not fit ${where}${widest.w.length > 14 ? `: "${widest.w}" is wider than its column at the smallest readable size` : ` with the rest (${texts.map((b) => b.id).join(", ")})`}. Shorten it or use a larger size.`);
}
function search(d, pics, base, loose = false) {
  const modes = modesOf(d);
  const { area } = safeOf(d);
  const grow2 = area.w / area.h >= 2.3 && d.layout !== "logo" ? 1.4 : 1;
  for (let s = grow2; s > 0.28; s -= 0.04)
    for (const mode of modes)
      for (const wide of [0, 1, 2]) {
        const r = layout(d, pics, { s: Math.round(s * 100) / 100, mode, wide, loose }, base);
        if (r)
          return r;
      }
  return !loose && (Object.values(d.edits).some((e) => e.dx || e.dy) || Object.keys(d.place).length > 0) ? search(d, pics, base, true) : null;
}
function modesOf(d) {
  const p = imageDoc().sizes[d.size]?.profile;
  if (!p || CENTERED.includes(d.layout))
    return ["whole"];
  const { area } = safeOf(d);
  if ((d.layout === "globe" || d.layout === "cube") && (p[1] - area.y) / area.h > 0.5)
    return ["above", "beside"];
  return ["beside"];
}
var probe;
function layout(d, pics, t, base) {
  const fonts2 = brandFonts();
  const m = probe ??= scratch(8, 8).ctx;
  const { w: W, h: H } = frameOf(d);
  const u = unitOf(d);
  const C = colorsOf(d.theme);
  const E = (id) => d.edits[id] ?? {};
  const small = smallest(d);
  const safe = safeOf(d);
  const profile = imageDoc().sizes[d.size]?.profile;
  const corner = imageDoc().sizes[d.size]?.corner;
  const S = { ...safe.area };
  if (t.mode === "beside" && profile) {
    const x = profile[0] + profile[2] + W * 0.012;
    S.w -= x - S.x;
    S.x = x;
  }
  const wide = S.w / S.h >= 1.4;
  const banner = S.w / S.h >= 2.3;
  const portrait = !wide;
  const min = Math.min(S.w, S.h);
  const gap = Math.max(small * 0.9, min * 0.03);
  const rulesAt = !FOOTLINE.includes(d.layout);
  const ruleTop = rulesAt && d.layout !== "banner" && d.layout !== "loader" ? true : rulesAt && d.layout === "loader";
  const ruleLeft = ruleTop;
  const mark = safe.circle;
  const centerLogo = d.layout === "logo" || d.layout === "partner";
  const minLock = logoMin(W, S.h, mark);
  const partnerOn = d.layout === "partner";
  let lockH = 0;
  const le = E("logo");
  const logoOn = d.logo && !le.hidden && (!OPTIONAL_LOGO.includes(d.layout) || !!le.anchor || le.hidden === false);
  if (d.layout === "logo") {
    const lw = mark ? S.w * 0.86 : (portrait ? 0.62 : 0.4) * S.w;
    lockH = Math.min(lw / (mark ? markRatio() : logoRatio()), S.h * (mark ? 1 : banner ? 0.3 : 0.26));
  } else if (d.layout === "partner")
    lockH = portrait ? S.w * 0.075 : Math.max(S.h * 0.1, minLock);
  else
    lockH = Math.max(minLock, portrait ? S.w * 0.036 : S.h * 0.052);
  lockH *= le.scale ?? 1;
  if (logoOn && lockH < minLock - 0.01)
    lockH = minLock;
  const inset = portrait ? S.w * 0.059 : min * 0.075;
  const foot = Math.max(portrait ? S.h * (S.h > S.w * 1.2 ? 0.08 : 0.1) : S.h * 0.14, rulesAt && (logoOn || d.layout === "plain") ? lockH * (1 + 2 * logoDoc().clear) + 4 * u : small * 2.2);
  const pad = portrait ? S.w * 0.045 : inset * 0.75;
  const marginR = portrait ? S.w * 0.045 : Math.max(inset, S.w * 0.03);
  const footY = rulesAt ? S.y + S.h - foot : S.y + S.h;
  const ri = { x: ruleLeft ? S.x + inset : S.x, y: ruleTop ? S.y + inset : S.y };
  const x0 = rulesAt ? ruleLeft ? ri.x + pad : S.x + Math.max(inset, marginR) : S.x + Math.max(W * 0.05, small);
  const x1 = S.x + S.w - (rulesAt ? marginR : Math.max(W * 0.05, small));
  const y0 = ruleTop ? ri.y + Math.max(pad * 0.75, small * 0.8) : S.y + Math.max(inset, small);
  const footTexts = [];
  let footTop = footY;
  if (FOOTLINE.includes(d.layout) && !mark) {
    const fx0 = profile ? profile[0] + profile[2] + W * 0.012 : x0;
    const fx1 = corner && bottomOf(S) > corner[1] ? corner[0] - W * 0.01 : x1;
    const right = d.copy["foot-right"]?.trim() ? ["foot-right", d.copy["foot-right"]] : void 0;
    const left = (d.copy["foot-left"] ?? imageDoc().foot.left).trim();
    const num2 = d.copy.number?.trim();
    const row = [left && !E("foot-left").hidden ? ["foot-left", left, "left"] : void 0, right && !E("foot-right").hidden ? [...right, "right"] : void 0, num2 && !E("number").hidden ? ["number", num2, right ? "center" : "right"] : void 0].filter((r) => !!r);
    const each = row.length > 1 ? (fx1 - fx0 - gap * (row.length - 1)) / row.length : fx1 - fx0;
    const bottom = S.y + S.h - Math.max(portrait ? S.w * 0.05 : S.h * 0.06, small * 0.9);
    for (const [id, text, at] of row) {
      const side = profile && row.length === 1 ? "center" : at;
      const size = small * (E(id).scale ?? 1);
      let l;
      for (const tracking of [0.26, 0.18, 0.08]) {
        l = lay(m, text, { family: fonts2.mono, weight: 400, size, tracking, leading: 1.5, caps: true, color: C.ink, align: side }, row.length > 1 && tracking > 0.08 ? Math.max(each, 1) : each);
        if (!l.overflow && l.lines.length === 1)
          break;
      }
      assertCovered(plain(text), { family: fonts2.mono, caps: true }, id);
      if (l.overflow || l.lines.length > 2)
        return null;
      const tail = side === "right" ? (l.style.tracking ?? 0) * size : 0;
      const w = l.width;
      const x = side === "left" ? fx0 : side === "right" ? fx1 - w + tail : S.x + S.w / 2 - (w - (l.style.tracking ?? 0) * size) / 2;
      footTexts.push({ id, l, x: x + (E(id).dx ?? 0) * W, y: bottom - l.height + (E(id).dy ?? 0) * H, w, text });
    }
    if (footTexts.length)
      footTop = Math.min(...footTexts.map((f) => bottom - f.l.height)) - gap * 0.8;
  }
  const logoLeft = le.anchor === "bottom-left";
  if (rulesAt && d.copy.number?.trim() && !E("number").hidden && d.numberAt !== "stack") {
    const id = "number";
    const size = small * (E(id).scale ?? 1);
    assertCovered(plain(d.copy.number), { family: fonts2.mono, caps: true }, id);
    const l = lay(m, d.copy.number, { family: fonts2.mono, weight: 400, size, tracking: 0.08, leading: 1.5, caps: true, color: C.ink }, S.w * 0.4);
    if (l.overflow || l.lines.length > 1)
      return null;
    const fx0 = profile && t.mode !== "beside" ? profile[0] + profile[2] + W * 0.012 : x0;
    footTexts.push({ id, l, x: (logoLeft || d.layout === "banner" && !E(d.lead).anchor?.includes("left") && E("art").anchor !== "right" && le.anchor !== "bottom-right" ? (corner && bottomOf(S) > corner[1] ? Math.min(x1, corner[0] - gap) : x1) - l.width : fx0) + (E(id).dx ?? 0) * W, y: footY + (S.y + S.h - footY - l.height) / 2 + (E(id).dy ?? 0) * H, w: l.width, text: d.copy.number });
  }
  const partner = partnerOn ? partnerRow(m, d, pics.partner ?? null, lockH, fonts2) : null;
  let logo = null;
  if (logoOn) {
    const lw = partner ? partner.total : lockH * (mark ? markRatio() : logoRatio());
    if (partner && lw > x1 - x0) {
      lockH = Math.max(minLock, lockH * ((x1 - x0) / lw));
      const again = partnerRow(m, d, pics.partner ?? null, lockH, fonts2);
      if (again.total > x1 - x0 + 0.5)
        return null;
      Object.assign(partner, again);
    }
    const w = partner ? partner.total : lw;
    const cl = logoClear(lockH);
    let x;
    let y;
    const a = le.anchor ?? (d.layout === "horizon" ? "top" : void 0);
    if (mark)
      [x, y] = [W / 2 - w / 2, H / 2 - lockH / 2];
    else if (centerLogo) {
      const top = S.y + Math.max(cl, S.h * (d.layout === "logo" ? 0.3 : portrait ? 0.14 : banner ? 0.04 : 0.14) - (d.layout === "logo" ? lockH / 2 : 0));
      [x, y] = [a === "top-left" ? x0 : a === "top-right" ? x1 - w : S.x + S.w / 2 - w / 2, a ? S.y + Math.max(inset, cl) : top];
    } else if (a?.startsWith("top"))
      [x, y] = [a === "top-left" ? Math.max(x0, ruleLeft ? ri.x + cl + 2 : 0) : a === "top" ? S.x + S.w / 2 - w / 2 : x1 - w, ruleTop ? ri.y + Math.max(cl + 2, pad * 0.6) : S.y + Math.max(cl, inset * 0.8)];
    else {
      const bx1 = corner && bottomOf(S) > corner[1] ? corner[0] - cl - W * 5e-3 : x1;
      const bx0 = profile && t.mode !== "beside" ? profile[0] + profile[2] + cl : x0;
      [x, y] = [logoLeft ? bx0 : bx1 - w, footY + (S.y + S.h - footY - lockH) / 2];
    }
    logo = { x: x + (le.dx ?? 0) * W, y: y + (le.dy ?? 0) * H, w, h: lockH };
  }
  const keepLogo = logo ? grow(logo, logoClear(lockH)) : null;
  const center = CENTERED.includes(d.layout);
  const he = E(d.lead);
  const stackAlign = center && !(he.anchor && he.anchor !== "top") ? "center" : !center && he.anchor === "top" ? "center" : "left";
  const flip = (d.layout === "cube" || d.layout === "banner") && wide && (d.layout === "banner" ? he.anchor?.includes("left") || E("art").anchor === "right" : he.anchor?.includes("right") || E("art").anchor === "left");
  const blocks = d.blocks.filter((b) => b.text.trim() && !E(b.id).hidden);
  const sizes = {};
  const tooSmall = () => blocks.every((b) => b.pref * t.s <= b.min + 0.01);
  if (t.s < 0.96 && tooSmall() && blocks.every((b) => b.pref * (t.s + 0.04) <= b.min + 0.01))
    return null;
  const build = (x, y, w, list = blocks, align = stackAlign) => {
    const items = [];
    let cy = y;
    for (const [i, b] of list.entries()) {
      const e = E(b.id);
      const size = base && e.scale !== void 0 && e.scale !== 1 && base.sizes[b.id] ? base.sizes[b.id] * e.scale : Math.max(b.min, b.pref * t.s);
      if (size < b.min - 0.5 && base)
        throw new TooLong(`${b.id}.scale ${e.scale} cannot fit: it would be ${Math.round(size)}px, under its smallest readable size here (${Math.round(b.min)}px). The smallest scale is ${Math.ceil(b.min / base.sizes[b.id] * 100) / 100}.`);
      sizes[b.id] = size;
      if (i)
        cy += b.gap * (b.gap > small ? Math.max(0.6, t.s) : 1);
      const style = b.face === "display" || b.face === "bullet" ? { family: fonts2.display, weight: 300, size, tracking: 0, leading: b.leading ?? 1.16, color: C.ink, accent: C.node, balance: b.face === "display", align: e.align ?? b.align ?? align } : { family: fonts2.mono, weight: 400, size, tracking: 0.08, leading: b.face === "tag" ? 1.2 : 1.5, color: b.muted ? C.muted : C.ink, caps: true, balance: b.face === "mono" && align === "center", justify: b.face === "mono" && align === "left" && !e.align, align: e.align ?? b.align ?? align };
      assertCovered(plain(b.text), style, b.id);
      const indent = b.face === "bullet" ? size * 1.3 : 0;
      const place = LEADS.includes(b.id) ? d.place : {};
      const col = place.textWidth ? place.textWidth * W : b.measure ? Math.min(w, b.measure * size) : w - indent;
      const tagH = size * 1.9;
      const tagPad = tagH * 0.5 + size * 0.35;
      const l = lay(m, b.text, b.face === "tag" ? { ...style, balance: false, justify: false } : style, b.face === "tag" ? w - tagPad * 2 : col);
      if (l.overflow || b.face === "tag" && l.lines.length > 1)
        return null;
      if (b.id === d.lead && t.s > 1 && !e.scale && l.lines.length > (banner ? 3 : 4))
        return null;
      const a = style.align ?? "left";
      const cw2 = b.face === "tag" ? l.width + tagPad * 2 : e.align && !b.measure ? col : Math.min(col, Math.max(l.width, l.justified ? l.measure : 0));
      let bx = x + indent + (align === "center" ? (w - indent - cw2) / 2 : 0) + (e.dx ?? 0) * W;
      if (place.textX !== void 0)
        bx = align === "center" ? place.textX * W - cw2 / 2 : place.textX * W;
      if (place.textY !== void 0)
        cy = place.textY * H;
      cy += (e.dy ?? 0) * H;
      if (b.face === "tag") {
        const tag = { x: bx, y: cy, w: cw2, h: tagH };
        items.push({ b, l, x: bx + tagPad, y: cy + (tagH - l.height) / 2, w: l.width, box: tag, tag });
        cy += tagH;
        continue;
      }
      const lines = lineBoxes(l, bx, cy, cw2);
      const box = lines.length ? { ...union(lines), y: cy, h: l.height } : { x: bx, y: cy, w: 0, h: 0 };
      const node = b.face === "bullet" ? { x: bx - indent + size * 0.36, y: cy + size * (b.leading ?? 1.16) / 2, r: size * 0.3 } : void 0;
      items.push({ b, l, x: bx, y: cy, w: cw2, box: node ? union([box, { x: node.x - node.r, y: node.y - node.r, w: node.r * 2, h: node.r * 2 }]) : box, node });
      cy += l.height;
    }
    return { items, x, y, w, h: items.length ? cy - y : 0 };
  };
  const moveStack = (s, dy) => ({ ...s, y: s.y + dy, items: s.items.map((i) => ({ ...i, y: i.y + dy, box: { ...i.box, y: i.box.y + dy }, tag: i.tag && { ...i.tag, y: i.tag.y + dy }, node: i.node && { ...i.node, y: i.node.y + dy } })) });
  const room = (x, y, w) => {
    if (!keepLogo || !logo || logo.y > S.y + S.h * 0.5 || rulesAt && logo.y >= footY)
      return { x, y, w };
    if (keepLogo.y > y + S.h * 0.45)
      return { x, y, w };
    const over = keepLogo.x < x + w && rightOf(keepLogo) > x;
    if (!over)
      return { x, y, w };
    const left = keepLogo.x - x;
    if (stackAlign === "left" && left > w * 0.6)
      return { x, y, w: left };
    return { x, y: Math.max(y, bottomOf(keepLogo) + gap * 0.6), w };
  };
  const layers = [];
  const paints = [];
  let stack = null;
  let art;
  const words = () => stack ? stack.items.map((i) => i.box).filter((r) => r.w > 0) : [];
  const others = () => [...footTexts.map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.l.height })), ...keepLogo ? [keepLogo] : []];
  const ae = E("art");
  const artOn = !ae.hidden;
  const pic = pics.picture ?? null;
  const regionTop = ruleTop ? ri.y : 0;
  const regionLeft = ruleLeft ? ri.x : 0;
  const picture = (r) => {
    const e = E("picture");
    const k = e.scale ?? 1;
    const b = { x: r.x + r.w * (1 - k) / 2 + (e.dx ?? 0) * W, y: r.y + r.h * (1 - k) / 2 + (e.dy ?? 0) * H, w: r.w * k, h: r.h * k };
    if (b.w < min * 0.16 || b.h < min * 0.16)
      return false;
    art = () => {
      const p = pic;
      paints.push((ctx) => {
        const f = fillOf(p, b.w, b.h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.x, b.y, b.w, b.h);
        ctx.clip();
        ctx.drawImage(p.canvas, b.x + (b.w - p.width * f) / 2, b.y + (b.h - p.height * f) / 2, p.width * f, p.height * f);
        if (d.shade > 0) {
          ctx.fillStyle = tokenAlpha("bg-dark", Math.min(0.92, d.shade / 100), "dark");
          ctx.fillRect(b.x, b.y, b.w, b.h);
        }
        ctx.restore();
        drawCorners(ctx, b, 16 * u, Math.max(1, u), C.ink);
      });
      layers.push({ id: "picture", kind: "picture", box: b, can: { move: true, scale: [0.5, 1.2] } });
    };
    return true;
  };
  const dome = (o) => {
    const r = o.r * (ae.scale ?? 1);
    const R = r * 1.035;
    const cx = o.cx + (ae.dx ?? 0) * W;
    const clear = Math.max(small * 0.7, 10 * u);
    let cy = o.prefTop + R;
    for (const b of [...words(), ...others()]) {
      if (b.y >= o.bottom)
        continue;
      const g = grow(b, clear);
      const dx = cx < g.x ? g.x - cx : cx > rightOf(g) ? cx - rightOf(g) : 0;
      if (dx < R)
        cy = Math.max(cy, Math.min(bottomOf(g), o.bottom) + Math.sqrt(R * R - dx * dx));
    }
    cy += (ae.dy ?? 0) * H;
    const top = cy - R;
    const show = o.bottom - top;
    if (show < o.minShow)
      return false;
    const rTop = o.top ?? regionTop;
    const region = { x: o.left, y: rTop, w: o.right - o.left, h: o.bottom - rTop };
    const fadeH = Math.min(show * 0.34, S.h * 0.14);
    const halfAt = (y) => Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
    const offL = cx - halfAt(o.bottom) < o.left - 0.5;
    const offR = cx + halfAt(o.bottom) > o.right + 0.5;
    const fadeW = Math.min(S.w * 0.07, (o.right - o.left) * 0.12);
    const bounds = { x: o.left + (offL ? fadeW * 0.6 : 0), y: Math.max(rTop, 0), w: 0, h: 0 };
    bounds.w = o.right - (offR ? fadeW * 0.6 : 0) - bounds.x;
    bounds.h = o.bottom - fadeH * 0.45 - bounds.y;
    const avoid = [...words(), ...others()];
    const nodeSize = (portrait ? S.w * 0.02 : Math.max(S.h * 0.028, W * 85e-4)) / u;
    const fades = (ctx) => {
      drawFade(ctx, { x: region.x, y: o.bottom - fadeH, w: region.w, h: fadeH }, "bottom", C.bg);
      if (offL)
        drawFade(ctx, { x: region.x, y: top - 4 * u, w: fadeW, h: o.bottom - top + 4 * u }, "left", C.bg);
      if (offR)
        drawFade(ctx, { x: rightOf(region) - fadeW, y: top - 4 * u, w: fadeW, h: o.bottom - top + 4 * u }, "right", C.bg);
    };
    art = () => {
      paints.push((ctx, po) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(region.x, region.y, region.w, region.h);
        ctx.clip();
        drawGlobe(ctx, { cx, cy, r, tilt: o.tilt, seed: d.seed, nodes: o.nodes, nodeSize, ring: o.ring, pole: o.pole, fade: () => fades(ctx) }, u, bounds, C.grid, C.node, C.bg, avoid, po.motion ?? {});
        ctx.restore();
      });
      const n = 40;
      const ink = [];
      for (let i = 0; i < n; i++) {
        const y = top + show * i / n;
        const half = halfAt(y + show / n / 2);
        const l = Math.max(region.x, cx - half);
        const rr = Math.min(rightOf(region), cx + half);
        if (rr > l)
          ink.push({ x: l, y, w: rr - l, h: show / n });
      }
      layers.push({ id: "art", kind: "art", box: { x: cx - R, y: top, w: R * 2, h: R * 2 }, ink, bleeds: true, fades: true, can: artCan(d.layout) });
    };
    return true;
  };
  const whole = (kind, r, fill, bleed = 0) => {
    const k = ae.scale ?? 1;
    const cx = r.x + r.w / 2 + (ae.dx ?? 0) * W;
    const cy = r.y + r.h / 2 + (ae.dy ?? 0) * H;
    const avoid = [...words(), ...others()];
    const nodeSize = (portrait ? S.w * 0.02 : Math.max(S.h * 0.028, W * 85e-4)) / u;
    const all = { x: 0, y: 0, w: W, h: H };
    if (kind === "globe") {
      const R = Math.min(r.w, r.h) / 2 * fill * k;
      if (R * 2 < min * 0.22)
        return false;
      const rad = R / 1.035;
      art = () => {
        paints.push((ctx, po) => drawGlobe(ctx, { cx, cy, r: rad, tilt: 22, seed: d.seed, nodes: 3, nodeSize: Math.min(nodeSize, R * 0.11 / u), ring: false, pole: false }, u, all, C.grid, C.node, C.bg, avoid, po.motion ?? {}));
        layers.push({ id: "art", kind: "art", box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 }, ink: slices(cx, cy, R, (y) => Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)))), can: artCan(d.layout) });
      };
      return true;
    }
    const size = Math.min(r.w / 2.22, r.h * (1 + bleed) / 2.56) * fill * k;
    const hw = size * 1.11;
    const hh = size * 1.28;
    if (hh * 2 < min * 0.26)
      return false;
    if (bleed) {
      const top = r.y + (ae.dy ?? 0) * H;
      const ccy = top + hh;
      const fadeH = Math.min(hh * 0.5, footY - top) * 0.5;
      const end = Math.min(footY, ccy + hh);
      art = () => {
        paints.push((ctx, po) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, W, footY);
          ctx.clip();
          drawCube(ctx, { x: cx, y: ccy + size, size, seed: d.seed, nodes: 5, nodeSize: Math.min(nodeSize, size * 0.085 / u) }, u, { x: 0, y: 0, w: W, h: end - fadeH }, C.grid, C.node, C.bg, avoid, po.motion ?? {});
          if (ccy + hh > footY - fadeH)
            drawFade(ctx, { x: cx - hw - 2, y: end - fadeH, w: hw * 2 + 4, h: fadeH }, "bottom", C.bg);
          ctx.restore();
        });
        const shown = end - fadeH * 0.6;
        layers.push({ id: "art", kind: "art", box: { x: cx - hw, y: top, w: hw * 2, h: hh * 2 }, ink: slices(cx, ccy, hh, (y) => Math.min(hw, (hh - Math.abs(y - ccy)) * Math.sqrt(3))).filter((q) => q.y < shown).map((q) => ({ ...q, h: Math.min(q.h, shown - q.y) })), fades: true, can: artCan(d.layout) });
      };
      return true;
    }
    art = () => {
      paints.push((ctx, po) => drawCube(ctx, { x: cx, y: cy + size, size, seed: d.seed, nodes: 5, nodeSize: Math.min(nodeSize, size * 0.085 / u) }, u, all, C.grid, C.node, C.bg, avoid, po.motion ?? {}));
      layers.push({ id: "art", kind: "art", box: { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 }, ink: slices(cx, cy, hh, (y) => Math.min(hw, (hh - Math.abs(y - cy)) * Math.sqrt(3))), can: artCan(d.layout) });
    };
    return true;
  };
  const fitsStack = (s, limit, xMax = x1) => s.items.every((i) => i.box.w === 0 || i.box.y + i.box.h <= limit + 0.5 && i.box.x >= S.x - 0.5 && rightOf(i.box) <= xMax + 0.5 && i.box.y >= S.y - 0.5 && !safe.avoid.some((a) => lineBoxes(i.l, i.x, i.y, i.w).some((r) => meet(r, a))));
  const moved = t.loose;
  const ok = (s, limit, xMax = x1) => !!s && (moved || fitsStack(s, limit, xMax));
  const profileLimit = (s, limit) => profile && t.mode === "above" && s.items.some((i) => i.box.x < profile[0] + profile[2]) ? Math.min(limit, profile[1] - gap * 0.4) : limit;
  const cw = x1 - x0;
  const relax = Object.entries(d.edits).some(([id, e]) => (e.scale ?? 1) > 1 && id !== "art" && id !== "logo" && id !== "loader") ? 0.6 : 1;
  const narrower = [1, 0.85, 0.7][t.wide];
  switch (d.layout) {
    case "globe": {
      if (banner) {
        const top = keepLogo && logo.y < S.y + S.h / 2 && rightOf(keepLogo) > x0 + cw * 0.4 ? bottomOf(keepLogo) : gap * 0.4;
        const h = footY - top;
        const R = h * 1.18 * (ae.scale ?? 1);
        const chord = 2 * Math.sqrt(2 * R * h - h * h);
        const artW = Math.min(chord * 0.9, cw * [0.6, 0.52, 0.44][t.wide]);
        const colW2 = blocks.length && (artOn || pic) ? cw - artW - gap * 1.5 : cw;
        const rm2 = room(x0, y0, colW2);
        stack = build(rm2.x, rm2.y, rm2.w);
        if (!ok(stack, profileLimit(stack ?? { items: [], x: 0, y: 0, w: 0, h: 0 }, footY - gap * 0.6)))
          return null;
        const rx0 = blocks.length ? x0 + colW2 + gap * 1.5 : x0;
        if (pic) {
          if (!picture({ x: rx0, y: y0, w: x1 - rx0, h: footY - gap * 0.6 - y0 }))
            return null;
        } else if (artOn) {
          const cx = blocks.length ? x1 - artW / 2 + (chord - artW) * 0.2 : S.x + S.w / 2;
          if (!dome({ cx, r: R / 1.035 / (ae.scale ?? 1), prefTop: top, bottom: footY, minShow: h * 0.75 * relax, tilt: 16, ring: false, pole: false, nodes: 5, left: blocks.length ? rx0 - gap * 0.5 : regionLeft, right: W, top: 0 }))
            return null;
        }
        break;
      }
      const colW = cw * (portrait ? [0.86, 0.94, 1][t.wide] : [0.58, 0.74, 0.96][t.wide]);
      const rm = room(x0, y0, colW);
      const heads = blocks.filter((b) => b.id !== "body" && b.id !== "note2");
      const notes = blocks.filter((b) => b.id === "body" || b.id === "note2");
      stack = build(rm.x, rm.y, he.anchor === "top" || he.anchor === "top-right" ? cw : rm.w, heads);
      if (!stack)
        return null;
      if (he.anchor === "top-right")
        stack = shiftRight(stack, x1);
      if (notes.length) {
        const ny = heads.length ? rm.y + stack.h + notes[0].gap : rm.y;
        const nw = notes.length > 1 ? (cw - gap * 2.5) / 2 : cw * (portrait ? 0.86 : 0.6);
        for (const [i, n] of notes.entries()) {
          const s = build(x0, ny, Math.min(nw, (n.measure ?? 99) * Math.max(n.min, n.pref * t.s) * (n.measure ? 1 : 1)), [n], he.anchor === "top" && notes.length === 1 ? "center" : "left");
          if (!s)
            return null;
          const item = s.items[0];
          const shift2 = i && notes.length > 1 ? x1 + (E(n.id).dx ?? 0) * W - (item.x + Math.max(item.w, item.l.width)) : he.anchor === "top-right" ? x1 - rightOf(item.box) : he.anchor === "top" ? (x0 + x1) / 2 - (item.box.x + item.box.w / 2) : 0;
          stack.items.push({ ...item, x: item.x + shift2, box: { ...item.box, x: item.box.x + shift2 } });
        }
      }
      if (!ok(stack, footY - gap))
        return null;
      if (pic) {
        const top = words().length ? Math.max(...words().map(bottomOf)) + gap : y0;
        if (!picture({ x: x0, y: top, w: cw, h: footY - gap * 0.8 - top }) || footY - top < S.h * 0.3)
          return null;
      } else if (artOn && !dome({ cx: S.x + S.w * 0.54, r: (portrait ? 1.06 : 0.62) * S.w, prefTop: S.y + S.h * (portrait ? 0.4 : 0.44), bottom: footY, minShow: S.h * (t.wide < 2 ? 0.24 : 0.2), tilt: 16, ring: false, pole: false, nodes: 6, left: regionLeft, right: W }))
        return null;
      break;
    }
    case "horizon":
    case "partner":
    case "logo": {
      if (d.layout !== "logo" && blocks.length) {
        const beside = profile ? W - 2 * (profile[0] + profile[2] + W * 0.012) : cw;
        const full = cw * (portrait ? [0.9, 0.96, 1][t.wide] : banner ? [0.5, 0.62, 0.8][t.wide] : [0.58, 0.72, 0.92][t.wide]);
        const under = logo && logo.y < S.y + S.h * 0.5 ? bottomOf(keepLogo) + gap * (banner ? 0.3 : 0.8) : 0;
        const top = d.layout === "partner" ? under || S.y + S.h * 0.12 : Math.max(under, S.y + S.h * (portrait ? 0.11 : banner ? 0.04 : 0.12));
        const cx = S.x + S.w / 2;
        stack = build(cx - full / 2, top, full);
        if (profile && stack?.items.some((i) => meet(grow(i.box, gap * 0.3), { x: profile[0], y: profile[1], w: profile[2], h: profile[3] })))
          stack = build(cx - Math.min(full, beside) / 2, top, Math.min(full, beside));
        if (!stack)
          return null;
        if (he.anchor === "top-left")
          stack = shiftLeft(stack, x0);
        if (he.anchor === "top-right")
          stack = shiftRight(stack, x1);
        if (!ok(stack, footTop - gap))
          return null;
      }
      if (mark)
        break;
      if (pic) {
        const top = Math.max(S.y + inset, ...words().map(bottomOf), logo ? bottomOf(keepLogo) : 0) + gap;
        const px0 = profile ? profile[0] + profile[2] + gap : x0;
        const px1 = profile ? W - px0 : x1;
        if (footTop - top < S.h * (banner ? 0.2 : 0.26) || !picture({ x: px0, y: top, w: px1 - px0, h: footTop - top }))
          return null;
      } else if (artOn) {
        const pref = d.layout === "logo" ? portrait ? 0.5 : 0.56 : d.layout === "partner" ? portrait ? 0.5 : 0.56 : portrait ? 0.4 : 0.46;
        if (!dome({ cx: S.x + S.w / 2, r: (portrait ? 0.92 : banner ? 0.62 : 0.75) * S.w, prefTop: S.y + S.h * pref, bottom: footTop, minShow: S.h * (banner ? (d.layout === "horizon" ? 0.3 : 0.2) * relax : 0.16), tilt: portrait ? 34 : 26, ring: true, pole: true, nodes: d.layout === "partner" ? 5 : 6, left: 0, right: W }))
          return null;
      }
      break;
    }
    case "cube": {
      if (portrait) {
        const rm2 = room(x0, y0, cw * [0.86, 0.94, 1][t.wide]);
        stack = build(rm2.x, rm2.y, rm2.w);
        if (!ok(stack, footY - gap))
          return null;
        const top = words().length ? Math.max(...words().map(bottomOf)) + gap : y0;
        const r3 = { x: x0, y: top, w: cw, h: footY - gap - top };
        if (pic ? !picture(r3) : artOn && (r3.h < S.h * 0.26 || !whole("cube", r3, 0.86)))
          return null;
        break;
      }
      const cubeTop = banner ? gap * 0.5 : 0;
      const artW = banner && !pic ? Math.min(cw * 0.46, (footY - cubeTop) * 1.4 * 2.22 / 2.56) * narrower * Math.max(1, ae.scale ?? 1) : cw * [0.4, 0.34, 0.28][t.wide] * (pic ? 1.1 : Math.max(1, ae.scale ?? 1));
      const colW = blocks.length && (artOn || pic) ? cw - artW - gap * (banner ? 1.5 : 1) : cw;
      const ax = flip || !blocks.length ? x0 : x0 + colW + gap * (banner ? 1.5 : 1);
      const tx = flip ? x0 + artW + gap : x0;
      const rm = room(tx, y0, colW);
      stack = build(rm.x, rm.y, rm.w);
      if (!stack)
        return null;
      const bottom = footY - gap * 0.8;
      if (he.anchor === "left" || he.anchor === "right")
        stack = moveStack(stack, Math.max(0, (bottom - rm.y - stack.h) / 2));
      if (he.anchor?.startsWith("bottom"))
        stack = moveStack(stack, Math.max(0, bottom - rm.y - stack.h));
      if (!ok(stack, profileLimit(stack, bottom)))
        return null;
      const r = { x: ax, y: ri.y + gap * 0.5, w: blocks.length ? artW : cw, h: footY - ri.y - gap };
      if (keepLogo && logo.y < S.y + S.h / 2 && meet(keepLogo, r)) {
        const b = bottomOf(r);
        r.y = bottomOf(keepLogo);
        r.h = b - r.y;
      }
      if (banner && !pic) {
        const rb = { x: ax, y: keepLogo && logo.y < S.y + S.h / 2 && meet(keepLogo, { ...r, y: cubeTop, h: footY - cubeTop }) ? bottomOf(keepLogo) : cubeTop, w: blocks.length ? artW : cw, h: 0 };
        rb.h = footY - rb.y;
        if (artOn && !whole("cube", rb, 1, 0.4))
          return null;
        break;
      }
      if (pic ? !picture(r) : artOn && !whole("cube", r, 0.86))
        return null;
      break;
    }
    case "banner": {
      const top = Math.max(S.y + Math.max(inset * 0.6, gap * 0.6), keepLogo && portrait && logo.y < S.y + S.h / 2 ? bottomOf(keepLogo) : 0);
      if (portrait) {
        stack = build(x0, 0, cw);
        if (!stack)
          return null;
        const sh = stack.h;
        const bottom2 = footY - gap;
        stack = moveStack(stack, bottom2 - sh);
        if (!ok(stack, bottom2 + 0.5) || bottom2 - sh < S.y)
          return null;
        const ty = blocks.length ? Math.min(...words().map((w) => w.y)) - gap * 1.4 : bottom2;
        const r3 = { x: x0, y: top, w: cw, h: ty - top };
        if (r3.h < S.h * 0.28 || (pic ? !picture(r3) : artOn && !whole("globe", r3, 0.86)))
          return null;
        break;
      }
      const artW = banner && !pic ? Math.min(cw * 0.4, H * 0.86) * narrower * Math.max(1, ae.scale ?? 1) : cw * [0.36, 0.3, 0.24][t.wide] * (pic ? 1.1 : Math.max(1, ae.scale ?? 1));
      const colW = blocks.length && (artOn || pic) ? cw - artW - gap * 1.5 : cw;
      const tx = flip ? x0 : x1 - colW;
      const ax = flip ? x1 - artW : x0;
      stack = build(tx, 0, colW);
      if (!stack)
        return null;
      const bottom = footY - gap * 0.6;
      const free = bottom - top - stack.h;
      if (free < -0.5 && !moved)
        return null;
      const under = keepLogo && logo.y < S.y + S.h / 2 && rightOf(keepLogo) > tx && keepLogo.x < tx + colW ? bottomOf(keepLogo) + gap * 0.3 : top;
      const free2 = bottom - under - stack.h;
      if (free2 < -0.5 && !moved)
        return null;
      stack = moveStack(stack, under + Math.max(0, he.anchor?.startsWith("top") ? 0 : he.anchor?.startsWith("bottom") ? free2 : free2 / 2));
      if (!ok(stack, bottom))
        return null;
      const tall = banner && !pic ? Math.min(H * 0.86, artW) : 0;
      const r = tall ? { x: blocks.length ? ax : x0, y: (H - tall) / 2, w: blocks.length ? artW : cw, h: tall } : { x: blocks.length ? ax : x0, y: S.y + gap * 0.4, w: blocks.length ? artW : cw, h: footY - S.y - gap * 0.8 };
      if (keepLogo && meet(keepLogo, r)) {
        const b = bottomOf(r);
        if (logo.y < S.y + S.h / 2)
          r.y = bottomOf(keepLogo);
        else
          r.h = keepLogo.y - r.y;
        if (logo.y < S.y + S.h / 2)
          r.h = b - r.y;
      }
      if (pic ? !picture(r) : artOn && !whole("globe", r, tall ? 1 : 0.87))
        return null;
      break;
    }
    case "plain": {
      const rm = room(x0, y0, cw * [0.78, 0.9, 1][t.wide]);
      stack = build(rm.x, rm.y, he.anchor === "top" ? cw : rm.w);
      if (stack && he.anchor === "top-right")
        stack = shiftRight(stack, x1);
      if (!ok(stack, footY - gap))
        return null;
      break;
    }
    case "loader": {
      const be = E("loader");
      const fs = Math.max(small, Math.min(cw * 0.03, S.h * 0.075)) * (be.scale ?? 1);
      const label = d.copy["loader-label"]?.trim() ?? "";
      const named = !!label || d.progress !== void 0;
      const barH = named ? fs * 4.1 : fs * 2;
      const barTop = (portrait ? Math.max(S.y + S.h * 0.56, 0) : footY - gap - barH) + (be.dy ?? 0) * H;
      const bx = x0 + (be.dx ?? 0) * W;
      const rm = room(x0, y0, cw * (portrait ? [0.86, 0.94, 1][t.wide] : [0.6, 0.78, 1][t.wide]));
      stack = build(rm.x, rm.y, he.anchor === "top" ? cw : rm.w);
      if (stack && he.anchor === "top-right")
        stack = shiftRight(stack, x1);
      const limit = portrait ? footY - gap * 2 - barH : barTop - gap;
      if (!ok(stack, limit) || barTop < S.y)
        return null;
      const bt = portrait ? Math.min(footY - gap - barH, Math.max(barTop, stack.y + stack.h + gap)) : barTop;
      const by = bt + barH - fs * 0.95;
      const progress = d.progress ?? 58;
      art = () => {
        paints.push((ctx, po) => drawBar(ctx, bx, by, cw, po.motion?.progress ?? progress, fs, C.ink, C.node, C.bg, po.motion ?? {}));
        layers.push({ id: "loader", kind: "art", box: { x: bx, y: by - fs * 0.95, w: cw, h: fs * 1.9 }, can: artCan("loader") });
      };
      if (named) {
        const style = { family: fonts2.mono, weight: 400, size: fs, tracking: 0.4, leading: 1.2, caps: true, color: C.ink };
        let room2 = cw;
        if (d.progress !== void 0) {
          const pl = lay(m, `${Math.round(progress)}%`, { ...style, tracking: 0.04, align: "right" }, cw);
          room2 -= pl.width + gap;
          footTexts.push({ id: "progress", l: pl, x: bx + cw - pl.width, y: bt, w: pl.width, text: `${Math.round(progress)}%` });
        }
        if (label && !E("loader-label").hidden) {
          assertCovered(plain(label), style, "loader-label");
          let l;
          for (const tracking of [0.4, 0.2, 0.08]) {
            l = lay(m, label, { ...style, tracking }, room2);
            if (!l.overflow && l.lines.length === 1)
              break;
          }
          if (l.overflow || l.lines.length > 1)
            return null;
          footTexts.push({ id: "loader-label", l, x: bx + (E("loader-label").dx ?? 0) * W, y: bt + (E("loader-label").dy ?? 0) * H, w: l.width, text: label });
        }
      }
      break;
    }
  }
  art?.();
  if (rulesAt && !E("rules").hidden && d.rules) {
    const top = ruleTop ? ri.y : void 0;
    const left = ruleLeft ? ri.x : void 0;
    paints.push((ctx, po) => drawRules(ctx, u, W, H, { top, left, bottom: footY }, C.grid, po.motion?.march ?? 0));
    const lw = Math.max(0.6, 1.1 * u);
    const ink = [{ x: left ?? 0, y: footY - lw / 2, w: W - (left ?? 0), h: lw }];
    if (top !== void 0)
      ink.push({ x: 0, y: top - lw / 2, w: W, h: lw });
    if (left !== void 0)
      ink.push({ x: left - lw / 2, y: 0, w: lw, h: H });
    layers.push({ id: "rules", kind: "art", box: { x: left ?? 0, y: top ?? 0, w: W - (left ?? 0), h: footY - (top ?? 0) }, ink, bleeds: true, can: { hide: true } });
  }
  const push = (id, l, x, y, w, raw, box, slot, extra = {}) => {
    layers.push({ id, kind: "text", box, ink: lineBoxes(l, x, y, w), text: { asked: raw.replace(/\s+/g, " ").trim(), drawn: drawnText(l, raw), size: l.size, color: l.style.color, ground: [C.bg], ...d.samples?.includes(slot) ? { sample: true } : {}, ...extra }, can: textCanFor(d.layout, id, d.lead, l.size, d.blocks.find((b) => b.id === id)?.min) });
  };
  if (stack)
    for (const i of stack.items) {
      if (i.tag) {
        const tag = i.tag;
        paints.push((ctx) => {
          ctx.save();
          ctx.strokeStyle = C.ink;
          ctx.globalAlpha = 0.7;
          ctx.lineWidth = Math.max(1, i.l.size * 0.075);
          ctx.setLineDash([]);
          hexPill(ctx, tag.x, tag.y, tag.w, tag.h);
          ctx.stroke();
          ctx.restore();
        });
      }
      if (i.node) {
        const n = i.node;
        paints.push((ctx) => drawNode(ctx, n.x, n.y, n.r, C.node, C.bg, Math.PI / 6));
      }
      paints.push((ctx) => drawLaid(ctx, i.l, i.x, i.y, i.w));
      push(i.b.id, i.l, i.x, i.y, i.w, i.b.raw ?? i.b.text, i.box, i.b.slot ?? i.b.id);
    }
  for (const f of footTexts) {
    paints.push((ctx, po) => {
      if (f.id === "progress" && po.motion?.progress !== void 0) {
        const pl = lay(m, `${Math.round(po.motion.progress)}%`, f.l.style, f.w * 3);
        drawLaid(ctx, pl, f.x + f.w - pl.width, f.y, pl.width);
      } else
        drawLaid(ctx, f.l, f.x, f.y, f.w);
    });
    push(f.id, f.l, f.x, f.y, f.w, f.text, { x: f.x, y: f.y, w: f.w, h: f.l.height }, f.id, f.id === "progress" || f.id === "foot-left" && d.copy["foot-left"] === void 0 ? { own: true } : {});
  }
  if (logo) {
    const lb = partner ? { ...logo, w: lockH * logoRatio() } : logo;
    paints.push((ctx, po) => {
      const k = po.motion?.logo;
      ctx.save();
      if (k) {
        ctx.globalAlpha = k.alpha;
        ctx.translate(lb.x + lb.w / 2, lb.y + lb.h / 2);
        ctx.scale(k.scale, k.scale);
        ctx.translate(-(lb.x + lb.w / 2), -(lb.y + lb.h / 2));
      }
      if (mark)
        drawMark(ctx, lb.x, lb.y, lockH, d.lockup === "ink" ? C.ink : C.node);
      else
        drawLogo(ctx, lb.x, lb.y, lockH, d.lockup === "ink" ? C.ink : C.node, C.ink);
      ctx.restore();
      if (partner)
        partner.draw(ctx, lb.x, lb.y, C);
    });
    layers.push({ id: "logo", kind: "logo", box: lb, logo: { clear: logoClear(lockH), min: minLock }, can: logoCanFor(d.layout, lockH / (le.scale ?? 1), minLock) });
    if (partner) {
      const pb = { x: lb.x + partner.at, y: lb.y + lockH / 2 - partner.ph / 2, w: partner.pw, h: partner.ph };
      layers.push(partner.laid ? { id: "partner-name", kind: "text", box: pb, ink: [pb], over: ["logo"], text: { asked: d.copy["partner-name"] ?? "", drawn: drawnText(partner.laid, d.copy["partner-name"] ?? ""), size: partner.laid.size, color: C.ink, ground: [C.bg], ...d.samples?.includes("partner-name") ? { sample: true } : {} }, can: {} } : { id: "partner", kind: "picture", box: pb, over: ["logo"], can: {} });
    }
  }
  const paint2 = (ctx, po = {}) => {
    ctx.save();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    const arts = (art ? 1 : 0) + (rulesAt && !E("rules").hidden && d.rules ? 1 : 0);
    paints.slice(0, arts).forEach((p) => p(ctx, po));
    if (!po.svg)
      drawGrain(ctx, d.grain, C.dark);
    paints.slice(arts).forEach((p) => p(ctx, po));
    ctx.restore();
  };
  return { plan: { layers, paint: paint2, frame: { w: W, h: H }, logo: logo ?? void 0 }, base: { sizes } };
}
function drawnText(l, raw) {
  const got = linesText(l).join(" ").replace(/^“(.*)”$/, (all, inside) => /^[“"]/.test(raw.trim()) ? all : inside);
  return got === plain(raw) || l.style.caps && got === plain(raw).toUpperCase() ? raw.replace(/\s+/g, " ").trim() : got;
}
var textCanFor = (layout2, id, lead, size, min) => {
  const can = textCan(layout2, id, lead);
  if (!can.scale)
    return can;
  return { ...can, scale: [min ? Math.min(1, Math.ceil(min / size * 100) / 100) : can.scale[0], can.scale[1]] };
};
var logoCanFor = (layout2, h, min) => {
  const can = logoCan(layout2);
  return { ...can, scale: [Math.min(1, Math.max(can.scale[0], Math.ceil(min / h * 100) / 100)), can.scale[1]] };
};
function slices(cx, cy, hh, half) {
  const n = 24;
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = cy - hh + 2 * hh * i / n;
    const w = half(y + hh / n);
    if (w > 0)
      out.push({ x: cx - w, y, w: w * 2, h: 2 * hh / n });
  }
  return out;
}
var slide = (s, f) => ({
  ...s,
  items: s.items.map((i) => {
    const dx = f(i);
    return { ...i, x: i.x + dx, box: { ...i.box, x: i.box.x + dx }, tag: i.tag && { ...i.tag, x: i.tag.x + dx }, node: i.node && { ...i.node, x: i.node.x + dx } };
  })
});
var shiftRight = (s, x1) => {
  const r = Math.max(...s.items.map((i) => rightOf(i.box)));
  return slide(s, () => x1 - r);
};
var shiftLeft = (s, x0) => slide(s, (i) => x0 - i.box.x);
function partnerRow(m, d, pic, lh, fonts2) {
  const name = (d.copy["partner-name"] ?? "").trim();
  const lw = lh * logoRatio();
  const gap = 74 / 304 * lh;
  const times = 46 / 304 * lh;
  let pw;
  let ph = lh * 0.82;
  let laid;
  if (pic) {
    pw = ph * pic.width / Math.max(1, pic.height);
    if (pw > lw * 1.6) {
      pw = lw * 1.6;
      ph = pw * pic.height / Math.max(1, pic.width);
    }
  } else {
    const style = { family: fonts2.display, weight: 400, size: lh * 0.62, leading: 1.2 };
    assertCovered(plain(name), style, "partner-name");
    laid = lay(m, name, style, Infinity);
    pw = laid.width;
    ph = laid.height;
  }
  const at = lw + gap * 2 + times;
  return {
    total: at + pw,
    at,
    pw,
    ph,
    laid,
    draw(ctx, x, y, C) {
      const cy = y + lh / 2;
      const cx = x + lw + gap + times / 2;
      ctx.save();
      ctx.strokeStyle = C.ink;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 6 / 304 * lh;
      ctx.lineCap = "round";
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx - times / 2, cy - times / 2);
      ctx.lineTo(cx + times / 2, cy + times / 2);
      ctx.moveTo(cx + times / 2, cy - times / 2);
      ctx.lineTo(cx - times / 2, cy + times / 2);
      ctx.stroke();
      ctx.restore();
      if (pic)
        ctx.drawImage(pic.canvas, x + at, cy - ph / 2, pw, ph);
      else if (laid)
        drawLaid(ctx, { ...laid, style: { ...laid.style, color: C.ink } }, x + at, cy - ph / 2 + lh * 0.03, pw);
    }
  };
}

// dist/assets/pdf.js
import { deflateSync as deflateSync2 } from "node:zlib";
function imagesToPdf(pages, pageWidthPt) {
  if (!pages.length)
    throw new Error("A PDF needs at least one page.");
  const objects = [];
  const add2 = (body) => {
    objects.push(typeof body === "string" ? Buffer.from(body, "latin1") : body);
    return objects.length;
  };
  add2("<< /Type /Catalog /Pages 2 0 R >>");
  add2("");
  const kids = [];
  for (const page of pages) {
    const ptW = pageWidthPt;
    const ptH = Math.round(pageWidthPt * page.height / page.width * 100) / 100;
    const data = deflateSync2(page.rgb, { level: 6 });
    const mask = page.alpha ? deflateSync2(page.alpha, { level: 6 }) : void 0;
    const smask = mask ? add2(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${mask.length} >>
stream
`, "latin1"), mask, Buffer.from("\nendstream", "latin1")])) : void 0;
    const img = add2(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${smask ? ` /SMask ${smask} 0 R` : ""} /Filter /FlateDecode /Length ${data.length} >>
stream
`, "latin1"), data, Buffer.from("\nendstream", "latin1")]));
    const content = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q`;
    const contents = add2(`<< /Length ${content.length} >>
stream
${content}
endstream`);
    kids.push(add2(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${contents} 0 R >>`));
  }
  objects[1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`, "latin1");
  const parts = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  const offsets = [];
  let at = parts[0].length;
  objects.forEach((body, i) => {
    const head = Buffer.from(`${i + 1} 0 obj
`, "latin1");
    const tail = Buffer.from("\nendobj\n", "latin1");
    offsets.push(at);
    parts.push(head, body, tail);
    at += head.length + body.length + tail.length;
  });
  const xref = [`xref
0 ${objects.length + 1}
0000000000 65535 f 
`, ...offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n 
`)].join("");
  parts.push(Buffer.from(`${xref}trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${at}
%%EOF
`, "latin1"));
  return Buffer.concat(parts);
}

// dist/assets/image.js
function imageSizes() {
  return Object.entries(imageDoc().sizes).map(([id, s]) => {
    const safe = safeOf({ size: id, w: s.w, h: s.h });
    return { id, group: s.group, label: s.label, width: s.w, height: s.h, aliases: s.aliases ?? [], safe: safe.area, avoid: safe.avoid, maxBytes: s.maxBytes, ...s.only ? { only: s.only } : {}, ...s.note ? { note: s.note } : {} };
  });
}
function sizeId(typed) {
  const t = typed.trim().toLowerCase();
  if (t === "custom")
    return "custom";
  const hit = imageSizes().find((s) => s.id === t || s.aliases.includes(t));
  if (!hit)
    throw unknown("size", typed, [...imageSizes().map((s) => s.id), "custom"]);
  return hit.id;
}
var sizesOf = (t) => imageSizes().filter((s) => !s.only || s.only.includes(t)).map((s) => s.id);
var COPY_ALIASES = { note: "body", title: "headline", subtitle: "body", footLeft: "foot-left", footRight: "foot-right", partnerName: "partner-name", loaderLabel: "loader-label", page: "number" };
var COPY = ["headline", "body", "note2", "badge", "number", "foot-left", "foot-right", "partner-name", "loader-label"];
var copyKey = (k) => COPY_ALIASES[k] ?? k;
var SETTINGS = ["theme", "lockup", "seed", "shade", "progress", "grain", "textX", "textY", "textSize", "textWidth", "edits", "sample"];
function designOf(req) {
  const template = pick("template", req.template, TEMPLATES);
  const size = req.size ? sizeId(req.size) : "og";
  if (size === "custom" && (!req.width || !req.height))
    throw new Error("A custom size needs --width and --height (160 to 4000).");
  if (size !== "custom" && (req.width || req.height))
    throw new Error(`--width and --height go with --size custom, not ${size}.`);
  const s = imageDoc().sizes[size];
  if (s?.only && !s.only.includes(template))
    throw new Error(s.only.length ? `${s.label} (${size}) holds the ${s.only.join(" or ")} template only, not ${template}.` : `${s.label} (${size}) is for your own layout: ${"design new compose --size"} ${size}, then add blocks.`);
  const w = s?.w ?? clampDim(req.width);
  const h = s?.h ?? clampDim(req.height);
  const t = imageDoc().templates[template];
  const set = req.set ?? {};
  const copy = {};
  const samples = [];
  for (const [k, v] of Object.entries(set)) {
    if (SETTINGS.includes(k) || v === void 0)
      continue;
    const key = copyKey(k);
    if (!COPY.includes(key))
      throw unknown("setting", k, [...COPY, ...SETTINGS]);
    if (typeof v !== "string")
      throw new Error(`"${k}" takes text.`);
    if (!t.slots.includes(key)) {
      if (v.trim())
        throw new Error(`The ${template} template has no place for --${key}. It takes ${t.slots.map((x) => `--${x}`).join(", ")}.${templatesWith(key).length ? ` --${key} goes with ${templatesWith(key).join(", ")}.` : ""}`);
      continue;
    }
    copy[key] = v;
  }
  let progress = set.progress;
  if (progress !== void 0 && template !== "loader")
    throw new Error(`--progress goes with loader, not ${template}.`);
  if (set.sample) {
    for (const [k, v] of Object.entries(t.sample)) {
      if (k === "progress")
        progress ??= Number(v);
      else if (copy[k] === void 0) {
        copy[k] = v;
        samples.push(k);
      }
    }
  }
  if (size === "avatar") {
    for (const k of Object.keys(copy))
      if (copy[k]?.trim() && !samples.includes(k))
        throw new Error(`A profile picture holds the mark alone: there is no room for --${k}.`);
  }
  for (const r of t.required)
    if (!copy[r]?.trim() && !(r === "partner-name" && req.partner))
      throw new Error(`The ${template} template needs --${r}${r === "partner-name" ? " (or --partner, a logo file)" : ""}. --sample fills in sample copy.`);
  const place = {};
  for (const k of ["textX", "textY", "textWidth"])
    if (set[k] !== void 0)
      place[k] = set[k];
  const d = {
    template,
    layout: template,
    size,
    w,
    h,
    theme: pick("theme", set.theme ?? "light", themeNames()),
    lockup: pick("lockup", set.lockup ?? "accent", lockupNames().filter((l) => l !== "mark")),
    copy,
    samples,
    blocks: [],
    lead: "headline",
    progress,
    logo: true,
    rules: true,
    seed: set.seed ?? 3,
    grain: set.grain ?? 100,
    shade: set.shade ?? 0,
    place,
    textSize: set.textSize,
    edits: set.edits ?? {}
  };
  d.blocks = blocksFor(d);
  return d;
}
var templatesWith = (slot) => TEMPLATES.filter((t) => imageDoc().templates[t].slots.includes(slot));
function blocksFor(d) {
  const sm = smallest(d);
  const { area: S } = safeOf(d);
  const { w: W } = frameOf(d);
  const wide = S.w / S.h >= 1.4;
  const banner = S.w / S.h >= 2.3;
  const large = /\*\S/.test(d.copy.headline ?? "");
  const min = large ? Math.max(1.35 * sm, 24 * W / 1200) : 1.35 * sm;
  const base = d.layout === "partner" ? 0.9 : 1;
  const u = unitOf(d);
  if (d.textSize !== void 0 && d.textSize * u < min - 0.5)
    throw new Error(`--text-size ${d.textSize} is under the smallest readable headline here (${Math.ceil(min / u)}).`);
  const pref = d.textSize ? d.textSize * u : Math.max(min * 1.22, base * (banner ? S.h * 0.11 : wide ? S.h * 0.08 : S.w * 0.066));
  const center = d.layout === "horizon" || d.layout === "partner";
  const gap = Math.max(sm * 0.95, pref * 0.5);
  const b = [];
  const add2 = (id, o) => {
    if (d.copy[id]?.trim())
      b.push({ id, text: d.copy[id], face: "mono", pref: sm * 1.08, min: sm, gap, ...o });
  };
  add2("badge", { face: "tag", pref: sm, align: center ? "center" : "left" });
  add2("headline", { face: "display", pref, min, gap: sm * 0.9 });
  const note = { measure: banner ? 44 : wide ? 26 : 30 };
  add2("body", note);
  add2("note2", { ...note, gap: gap * 0.9 });
  return b;
}
var FORMATS = ["png", "svg", "jpg", "webp", "pdf"];
function drawFormats(d, pictures, formats, scale = 1, po = {}) {
  checkPictures(d, pictures);
  const plan = compose(d, pictures);
  const { w, h } = plan.frame;
  const files = {};
  if (formats.some((f) => f !== "svg")) {
    const s = surface(w, h, { scale });
    plan.paint(s.ctx, po);
    for (const f of formats) {
      if (f === "png")
        files.png = toPng(s, { opaque: true });
      else if (f === "jpg" || f === "webp")
        files[f] = toLossy(s, f);
      else if (f === "pdf")
        files.pdf = imagesToPdf([toRgb(s)], w * 72 / 96);
    }
  }
  if (formats.includes("svg")) {
    const s = surface(w, h, { svg: true });
    plan.paint(s.ctx, { ...po, svg: true });
    files.svg = Buffer.from(toSvg(s));
  }
  return { files, layers: plan.layers, width: Math.round(w * scale), height: Math.round(h * scale), ...plan.notes ? { notes: plan.notes } : {} };
}
function checkPictures(d, pictures) {
  if (pictures.picture && (d.layout === "loader" || d.layout === "plain" || d.size === "avatar"))
    throw new Error(`The ${d.template} ${d.size === "avatar" ? "profile picture" : "template"} holds no picture; --image goes with ${TEMPLATES.filter((t) => imageDoc().templates[t].picture).join(", ")}.`);
  if (pictures.partner && d.layout !== "partner")
    throw new Error("--partner goes with the partner template.");
}
function renderDesign(d, pictures = {}, opts = { png: true }) {
  const r = drawFormats(d, pictures, [...opts.png !== false ? ["png"] : [], ...opts.svg ? ["svg"] : []], opts.scale ?? 1, { motion: opts.motion });
  return { png: r.files.png, svg: r.files.svg?.toString("utf8"), width: r.width, height: r.height, layers: r.layers };
}
var slotsOf = (t) => imageDoc().templates[t].slots;
function imageCatalog() {
  const doc6 = imageDoc();
  return {
    templates: TEMPLATES.map((id) => ({
      id,
      name: doc6.templates[id].label,
      description: doc6.templates[id].description,
      slots: slotsOf(id),
      required: doc6.templates[id].required,
      sample: doc6.templates[id].sample,
      sizes: sizesOf(id),
      layers: layersOf(id, slotsOf(id), doc6.templates[id].picture),
      picture: doc6.templates[id].picture ? "image (any picture, in the drawing's place)" : "none",
      partner: id === "partner" ? "partner (a logo file, only when passed)" : void 0
    })),
    sizes: [...imageSizes(), { id: "custom", group: "custom", label: "Custom", width: 0, height: 0, aliases: [], note: "--width and --height, 160 to 4000" }],
    sizeNotes: doc6.sizeNotes,
    social: doc6.social,
    formats: FORMATS,
    copyAliases: COPY_ALIASES,
    themes: Object.entries(doc6.themes).map(([id, t]) => ({ id, label: t.label, description: t.description })),
    lockups: lockupNames().filter((l) => l !== "mark"),
    notes: doc6.notes
  };
}

// dist/assets/deck.js
import { readFileSync as readFileSync7 } from "node:fs";
var doc3;
var deckDoc = () => doc3 ??= JSON.parse(readFileSync7(pkgPath("brand", "assets", "deck.json"), "utf8"));
var slideTypes = () => Object.keys(deckDoc().slides);
function deckCatalog() {
  const d = deckDoc();
  return {
    size: { width: d.width, height: d.height },
    slides: slideTypes().map((id) => {
      const s = d.slides[id];
      return { id, name: s.name, from: s.from, description: s.description, theme: s.theme, slots: s.slots, required: s.required, sample: s.sample, layers: slideLayers(id) };
    }),
    aliases: { title: "headline (the quote on a quote slide)", note: "body" },
    themes: themeNames()
  };
}
var leadOf = (t) => t === "stat" || t === "quote" ? t : "headline";
function slideLayers(id) {
  const s = deckDoc().slides[id];
  const ids = s.slots.flatMap((k) => k === "items" ? Array.from({ length: 6 }, (_, i) => `item-${i + 1}`) : k === "url" ? ["foot-left"] : k === "tagline" ? ["foot-right"] : [k]);
  return layersOf(s.layout, ids, id === "image", leadOf(id));
}
var RESERVED = ["type", "theme", "seed", "picture", "image", "sample", "edits"];
function slotsFor(type, given) {
  const s = deckDoc().slides[type];
  const copy = {};
  const samples = [];
  for (const [k, v] of Object.entries(given)) {
    if (RESERVED.includes(k) || v === void 0)
      continue;
    const key = (k === "title" || k === "headline") && type === "quote" ? "quote" : k === "title" ? "headline" : k === "note" ? "body" : k === "body" && type === "quote" ? "attribution" : k;
    if (!s.slots.includes(key))
      throw new Error(`A ${type} slide does not take "${k}". It takes ${s.slots.map((x) => `"${x}"`).join(", ")}.`);
    if (copy[key] !== void 0)
      throw new Error(`A ${type} slide was given "${key}" twice (as "${k}").`);
    if (Array.isArray(v) && v.every((x) => typeof x === "string"))
      copy[key] = v.join(" | ");
    else if (typeof v === "string")
      copy[key] = v;
    else
      throw new Error(`A ${type} slide's "${k}" takes text.`);
  }
  if (given.sample) {
    for (const [k, v] of Object.entries(s.sample))
      if (copy[k] === void 0) {
        copy[k] = v;
        samples.push(k);
      }
  }
  for (const r of s.required)
    if (!copy[r]?.trim())
      throw new Error(`A ${type} slide needs "${r}"${r === "headline" ? ' (or "title")' : ""}. Sample copy fills it in with --sample (or "sample": true).`);
  return { copy, samples };
}
function slideDesign(slide2) {
  const type = pick("slide type", slide2.type, slideTypes());
  const def = deckDoc().slides[type];
  const { copy, samples } = slotsFor(type, slide2);
  const W = deckDoc().width;
  const H = deckDoc().height;
  const at = { size: "custom", w: W, h: H };
  const u = unitOf(at);
  const sm = smallest({ ...at, shown: deckDoc().shown });
  const head = H * 0.076;
  const min = sm * 1.35;
  const c = { ...copy };
  if (copy.url !== void 0)
    c["foot-left"] = copy.url;
  if (copy.tagline !== void 0)
    c["foot-right"] = copy.tagline;
  const blocks = [];
  const add2 = (id, o) => {
    if (copy[id]?.trim())
      blocks.push({ id, text: copy[id], face: "mono", pref: sm * 1.05, min: sm, gap: 34 * u, ...o });
  };
  const center = def.layout === "horizon";
  if (type === "section")
    add2("number", { pref: head * 0.42, min: sm, muted: true });
  if (type === "stat")
    add2("stat", { face: "display", pref: head * 2.6, min: head * 1.1, leading: 1 });
  add2("badge", { face: "tag", pref: sm, align: center ? "center" : "left" });
  add2("headline", { face: "display", pref: head, min, gap: type === "stat" ? 18 * u : 24 * u });
  add2("quote", { face: "display", pref: head * 1.06, min });
  if (type === "quote" && copy.quote && !/^[“"]/.test(copy.quote.trim())) {
    blocks[0].text = `\u201C${copy.quote.trim()}\u201D`;
    blocks[0].raw = copy.quote;
  }
  add2("attribution", { muted: true, gap: 48 * u });
  const items = (copy.items ?? "").split("|").map((x) => x.trim()).filter(Boolean);
  if (items.length > 6)
    throw new Error(`A bullets slide holds up to 6 points; it was given ${items.length}. Split it.`);
  items.forEach((text, i) => blocks.push({ id: `item-${i + 1}`, slot: "items", text, face: "bullet", pref: head * 0.62, min: sm * 1.1, gap: i ? head * 0.4 : 52 * u, leading: 1.25 }));
  add2("body", { measure: 30 });
  add2("note2", { measure: 30 });
  return {
    template: `${type} slide`,
    layout: def.layout,
    ...at,
    theme: pick("theme", slide2.theme ?? def.theme, themeNames()),
    lockup: "accent",
    copy: c,
    samples: samples.flatMap((s) => s === "url" ? ["foot-left"] : s === "tagline" ? ["foot-right"] : [s]),
    blocks,
    lead: leadOf(type),
    numberAt: "stack",
    logo: true,
    rules: true,
    seed: slide2.seed ?? 3,
    grain: 100,
    shade: 0,
    place: {},
    edits: slide2.edits ?? {}
  };
}
var picturesOf = (s) => ({ picture: s.picture ?? null });
function drawSlide(ctx, slide2, opts = {}) {
  compose(slideDesign(slide2), picturesOf(slide2)).paint(ctx, opts);
}
function renderSlide(slide2, opts = { png: true }) {
  const plan = compose(slideDesign(slide2), picturesOf(slide2));
  const { w, h } = plan.frame;
  const k = opts.scale ?? 1;
  const out = { width: w * k, height: h * k, layers: plan.layers };
  if (opts.png !== false) {
    const s = surface(w, h, { scale: k });
    plan.paint(s.ctx);
    out.png = toPng(s, { opaque: true });
    out.rgb = toRgb(s).rgb;
  }
  if (opts.svg) {
    const s = surface(w, h, { svg: true });
    plan.paint(s.ctx, { svg: true });
    out.svg = toSvg(s);
  }
  return out;
}

// dist/assets/merch.js
import { readFileSync as readFileSync8 } from "node:fs";
var PX_PER_IN = 300;
var doc4;
var merchDoc = () => doc4 ??= JSON.parse(readFileSync8(pkgPath("brand", "assets", "merch.json"), "utf8"));
var merchItems = () => merchDoc().items;
var findItem = (id) => {
  const name = pick("item", id, merchItems().map((i) => i.id));
  return merchItems().find((i) => i.id === name);
};
function merchCatalog() {
  return {
    items: merchItems().map((i) => ({
      id: i.id,
      name: i.name,
      trim: { width: i.size[0], height: i.size[1], unit: "in" },
      bleed: i.bleed,
      safe: i.safe,
      method: i.method,
      variants: i.variants,
      pixels: { width: Math.round((i.size[0] + 2 * i.bleed) * PX_PER_IN), height: Math.round((i.size[1] + 2 * i.bleed) * PX_PER_IN), dpi: PX_PER_IN },
      dieCut: Boolean(i.cut),
      slots: [...new Set(i.layers.flatMap((l) => l.type === "text" ? [l.slot] : []))],
      defaults: merchDoc().slots,
      sample: merchDoc().sample,
      picture: i.layers.some((l) => l.type === "art" && l.picture),
      source: i.source
    })),
    variants: Object.entries(merchDoc().variants).map(([id, v]) => ({ id, ...v })),
    note: "Sizes are common vendor print areas (conventions, not a standard): confirm with the vendor template before ordering."
  };
}
function variantColors(v) {
  if (v.one) {
    const c2 = tokenColor(v.one, v.mode ?? "light");
    return { bg: "rgba(0, 0, 0, 0)", ink: c2, muted: c2, line: c2, grid: tokenAlpha(v.one, 0.85, v.mode ?? "light"), node: c2, dark: v.mode === "dark", mark: c2 };
  }
  const c = colorsOf(v.theme);
  return { ...c, mark: c.node };
}
function drawItem(ctx, item, req = {}) {
  const variant = pick(`variant for ${item.id}`, req.variant ?? item.variants[0], item.variants);
  const v = merchDoc().variants[variant];
  const c = variantColors(v);
  const o = item.bleed * PX_PER_IN;
  const W = (item.size[0] + 2 * item.bleed) * PX_PER_IN;
  const H = (item.size[1] + 2 * item.bleed) * PX_PER_IN;
  const takes = new Set(item.layers.flatMap((l) => l.type === "text" ? [l.slot] : []));
  for (const k of Object.keys(req.slots ?? {}))
    if (!takes.has(k))
      throw new Error(`${item.id} does not draw --${k}.${takes.size ? ` It takes ${[...takes].map((s) => `--${s}`).join(", ")}.` : " It takes no text."}`);
  if (req.picture && !item.layers.some((l) => l.type === "art" && l.picture))
    throw new Error(`${item.id} holds no picture; --image goes with ${merchItems().filter((i) => i.layers.some((l) => l.type === "art" && l.picture)).map((i) => i.id).join(", ")}.`);
  const slots = { ...merchDoc().slots, ...req.sample ? merchDoc().sample : {}, ...req.slots };
  const px = (l) => {
    const gone = Object.keys(l.without ?? {}).find((s) => !slots[s]?.trim());
    const b = gone ? l.without[gone] : l.box;
    return { x: b[0] * PX_PER_IN + o, y: b[1] * PX_PER_IN + o, w: b[2] * PX_PER_IN, h: b[3] * PX_PER_IN };
  };
  const fonts2 = brandFonts();
  const layers = [];
  const u = PX_PER_IN / 100;
  const all = { x: 0, y: 0, w: W, h: H };
  if (v.ground) {
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);
  }
  const keep = [];
  const texts = [];
  for (const l of item.layers) {
    if (l.type === "logo")
      keep.push(px(l));
    else if (l.type === "text") {
      const b = px(l);
      const value = slots[l.slot] ?? "";
      if (!value.trim())
        continue;
      const style = l.face === "mono" ? { family: fonts2.mono, weight: 400, size: l.size * PX_PER_IN, tracking: 0.08, leading: 1.4, color: c.ink, caps: true } : { family: fonts2.display, weight: 300, size: l.size * PX_PER_IN, tracking: 0, leading: 1.16, color: c.ink, accent: c.node, balance: true };
      const f = fit(scratch(8, 8).ctx, value, style, b.w, l.maxLines ?? 99, l.face === "mono" ? 0.6 : 0.36, `${item.id} ${l.slot}`, l.face === "mono" ? Infinity : b.h);
      texts.push({ f, box: b });
      keep.push({ x: b.x, y: b.y, w: f.width, h: f.height });
      const sample = !!req.sample && !req.slots?.[l.slot] && l.slot in merchDoc().sample;
      const drawn = linesText(f).join(" ");
      layers.push({ id: l.slot, kind: "text", box: { x: b.x, y: b.y, w: f.width, h: f.height }, ink: lineBoxes(f, b.x, b.y, b.w), text: { asked: value, drawn: drawn === plain(value) || style.caps && drawn === plain(value).toUpperCase() ? value : drawn, size: f.size, color: c.ink, ground: v.ground ? [c.bg] : [], ...sample ? { sample: true } : {}, ...req.slots?.[l.slot] === void 0 && !sample ? { own: true } : {} }, can: {} });
    }
  }
  const hole = v.ground ? c.bg : CUT;
  for (const l of item.layers) {
    if (l.type === "rules") {
      const b = px(l);
      const inset = Math.min(b.w, b.h) * 0.075;
      ctx.save();
      ctx.translate(b.x, b.y);
      drawRules(ctx, u, b.w, b.h, { top: inset, left: inset, bottom: b.h - Math.min(b.w, b.h) * 0.14 }, c.grid);
      ctx.restore();
      const lw = 1.1 * u;
      const foot = b.y + b.h - Math.min(b.w, b.h) * 0.14;
      layers.push({ id: "rules", kind: "art", box: b, ink: [{ x: b.x, y: b.y + inset - lw / 2, w: b.w, h: lw }, { x: b.x + inset, y: foot - lw / 2, w: b.w - inset, h: lw }, { x: b.x + inset - lw / 2, y: b.y, w: lw, h: b.h }], bleeds: true, can: {} });
    } else if (l.type === "art") {
      const b = px(l);
      if (l.picture && req.picture) {
        const p = req.picture;
        const inset = 0.6 * PX_PER_IN;
        const r = { x: b.x + inset * 2.6, y: b.y + inset, w: b.w - inset * 4.2, h: b.h - inset * 2 };
        const k = fillOf(p, r.w, r.h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(r.x, r.y, r.w, r.h);
        ctx.clip();
        ctx.drawImage(p.canvas, r.x + (r.w - p.width * k) / 2, r.y + (r.h - p.height * k) / 2, p.width * k, p.height * k);
        ctx.restore();
        drawCorners(ctx, r, 0.16 * PX_PER_IN, 0.01 * PX_PER_IN, c.ink);
        layers.push({ id: "picture", kind: "picture", box: r, can: {} });
        continue;
      }
      const seed = req.seed ?? l.seed;
      const nodeSize = Math.min(b.w, b.h) * 0.025 / u;
      if (l.art === "dome") {
        const fade = b.h * 0.22;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, b.y - o, W, b.h + o);
        ctx.clip();
        const r = b.w * 0.46;
        drawGlobe(ctx, { cx: b.x + b.w / 2, cy: b.y + r * 1.04, r, tilt: 26, seed, nodes: 5, nodeSize, ring: true, pole: true }, u, { x: b.x, y: b.y, w: b.w, h: b.h - fade * 0.5 }, c.grid, c.mark, hole, keep);
        drawFade(ctx, { x: 0, y: b.y + b.h - fade, w: W, h: fade }, "bottom", c.bg);
        ctx.restore();
        layers.push({ id: "art", kind: "art", box: b, bleeds: true, can: {} });
      } else if (l.art === "globe") {
        const R = Math.min(b.w, b.h) / 2 * 0.98;
        drawGlobe(ctx, { cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: R / 1.035, tilt: 22, seed, nodes: 5, nodeSize, ring: false, pole: false }, u, all, c.grid, c.mark, hole, keep);
        layers.push({ id: "art", kind: "art", box: { x: b.x + b.w / 2 - R, y: b.y + b.h / 2 - R, w: R * 2, h: R * 2 }, can: {} });
      } else {
        const size = Math.min(b.w / 2.22, b.h / 2.56) * 0.96;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        drawCube(ctx, { x: cx, y: cy + size, size, seed, nodes: 4, nodeSize }, u, all, c.grid, c.mark, hole, keep);
        layers.push({ id: "art", kind: "art", box: { x: cx - size * 1.11, y: cy - size * 1.28, w: size * 2.22, h: size * 2.56 }, can: {} });
      }
    }
  }
  for (const l of item.layers) {
    if (l.type !== "logo")
      continue;
    const b = px(l);
    const ratio = l.part === "mark" ? markRatio() : logoRatio();
    const h = Math.min(b.h, b.w / ratio);
    const at = { x: b.x + (b.w - h * ratio) / 2, y: b.y + (b.h - h) / 2, w: h * ratio, h };
    if (l.part === "mark")
      drawMark(ctx, at.x, at.y, h, c.mark);
    else
      drawLogo(ctx, at.x, at.y, h, c.mark, c.ink);
    layers.push({ id: layers.some((x) => x.id === "logo") ? "logo-2" : "logo", kind: "logo", box: at, logo: { clear: logoDoc().clear * h, min: 0.25 * PX_PER_IN }, can: {} });
  }
  for (const t of texts)
    drawLaid(ctx, t.f, t.box.x, t.box.y, t.box.w);
  if (req.guides) {
    ctx.save();
    ctx.strokeStyle = tokenColor("orange");
    ctx.lineWidth = 3;
    if (item.bleed)
      ctx.strokeRect(o, o, item.size[0] * PX_PER_IN, item.size[1] * PX_PER_IN);
    const s = item.safe * PX_PER_IN;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(o + s, o + s, item.size[0] * PX_PER_IN - 2 * s, item.size[1] * PX_PER_IN - 2 * s);
    ctx.restore();
  }
  return { variant, width: W, height: H, layers };
}
function cutPath(item) {
  if (!item.cut)
    return "";
  const o = item.bleed * PX_PER_IN;
  const w = item.size[0] * PX_PER_IN;
  const h = item.size[1] * PX_PER_IN;
  const p = h / 2;
  const d = `M${o + p} ${o}H${o + w - p}L${o + w} ${o + h / 2}L${o + w - p} ${o + h}H${o + p}L${o} ${o + h / 2}Z`;
  return `<g id="CutContour"><path d="${d}" fill="none" stroke="#FF00FF" stroke-width="3"/></g>`;
}
function drawCut(ctx, item) {
  if (!item.cut)
    return;
  const o = item.bleed * PX_PER_IN;
  hexPill(ctx, o, o, item.size[0] * PX_PER_IN, item.size[1] * PX_PER_IN);
}
function renderItem(item, req = {}) {
  const widthIn = item.size[0] + 2 * item.bleed;
  const heightIn = item.size[1] + 2 * item.bleed;
  const W = Math.round(widthIn * PX_PER_IN);
  const H = Math.round(heightIn * PX_PER_IN);
  const dpi = req.dpi ?? PX_PER_IN;
  const out = { layers: [], variant: "", width: Math.round(widthIn * dpi), height: Math.round(heightIn * dpi), widthIn, heightIn, dpi };
  if (req.png !== false || req.pdf) {
    const s = surface(W, H, { scale: dpi / PX_PER_IN });
    ({ variant: out.variant, layers: out.layers } = drawItem(s.ctx, item, req));
    if (req.guides && item.cut) {
      s.ctx.save();
      drawCut(s.ctx, item);
      s.ctx.strokeStyle = tokenColor("orange");
      s.ctx.lineWidth = 3;
      s.ctx.stroke();
      s.ctx.restore();
    }
    if (req.png !== false)
      out.png = toPng(s, { dpi });
    if (req.pdf)
      out.pdf = imagesToPdf([toRgba(s)], widthIn * 72);
  }
  if (req.svg) {
    const s = surface(W, H, { svg: true });
    ({ variant: out.variant, layers: out.layers } = drawItem(s.ctx, item, req));
    out.svg = toSvg(s, { widthIn, heightIn }).replace(/<\/svg>\s*$/, `${cutPath(item)}</svg>
`);
  }
  return out;
}

// dist/assets/video.js
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync as mkdirSync2, readFileSync as readFileSync9 } from "node:fs";
import { dirname as dirname3, join as join3 } from "node:path";
var doc5;
var videoDoc = () => doc5 ??= JSON.parse(readFileSync9(pkgPath("brand", "assets", "video.json"), "utf8"));
var videoTemplates = () => Object.keys(videoDoc().templates);
function hasFfmpeg() {
  if (process.env.DS_NO_FFMPEG)
    return false;
  return spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
}
function videoCatalog() {
  const d = videoDoc();
  return {
    templates: videoTemplates().map((id) => ({ id, ...d.templates[id] })),
    sizes: Object.entries(d.sizes).map(([id, [width, height]]) => ({ id, width, height })),
    fps: d.fps,
    curves: d.curves,
    themes: themeNames(),
    formats: ["mp4", "webm", "frames", "all"],
    encoder: "ffmpeg (H.264 MP4, VP9 WebM) when installed; otherwise PNG frames."
  };
}
function bezier([x1, y1, x2, y2]) {
  const at = (a, b, t) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  return (x) => {
    if (x <= 0)
      return 0;
    if (x >= 1)
      return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x)
        lo = mid;
      else
        hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
var clamp01 = (n) => Math.max(0, Math.min(1, n));
function videoDesign(o) {
  const t = videoDoc().templates[pick("video template", o.template, videoTemplates())];
  const [width, height] = videoDoc().sizes[pick("size", o.size, Object.keys(videoDoc().sizes))];
  const size = o.size === "vertical" ? { size: "story" } : o.size === "square" ? { size: "square" } : { size: "custom", width, height };
  return designOf({ template: t.from, ...size, set: { ...o.set, ...o.theme ? { theme: o.theme } : {}, ...o.seed ? { seed: o.seed } : {} } });
}
function videoPlan(o) {
  const design = videoDesign(o);
  checkPictures(design, o.pictures ?? {});
  return { plan: compose(design, o.pictures ?? {}), design };
}
function drawVideoFrame(ctx, o, time, made = videoPlan(o)) {
  const v = videoDoc();
  const t = v.templates[o.template];
  const seconds = o.seconds ?? t.seconds;
  const march = Math.max(1, Math.round(seconds / 8 * 2)) * (time / seconds);
  const turnCurve = bezier(v.curves.turn);
  const beat = time / 4;
  const turn = (Math.floor(beat) + turnCurve(clamp01(beat % 1 / 0.15))) * (Math.PI / 3);
  if (o.template === "loader") {
    const fill = bezier(v.curves.fill)(clamp01(time / 1.2));
    const target = made.design.progress ?? 58;
    made.plan.paint(ctx, { motion: { march, turn, progress: Math.round((4 + (target - 4) * fill) * 10) / 10 } });
    return;
  }
  if (o.template === "logo") {
    const pop = bezier(v.curves.pop)(clamp01(time / 0.48));
    made.plan.paint(ctx, { motion: { march, turn, logo: { alpha: pop, scale: 0.92 + 0.08 * pop } } });
    return;
  }
  made.plan.paint(ctx, { motion: { march, turn } });
}
function* videoFrames(o) {
  const seconds = o.seconds ?? videoDoc().templates[o.template].seconds;
  const made = videoPlan(o);
  const { w, h } = frameOf(made.design);
  const count = Math.round(seconds * o.fps);
  for (let i = 0; i < count; i++) {
    const s = surface(w, h);
    drawVideoFrame(s.ctx, o, i / o.fps, made);
    yield { index: i, rgba: pixelsOf(s).data, png: () => toPng(s, { opaque: true }) };
  }
}
function videoStill(o, time) {
  const made = videoPlan(o);
  const { w, h } = frameOf(made.design);
  const s = surface(w, h);
  drawVideoFrame(s.ctx, o, time, made);
  return { png: toPng(s, { opaque: true }), width: w, height: h };
}
async function encode(frames, o) {
  for (const out of o.outputs)
    mkdirSync2(dirname3(out.path), { recursive: true });
  const args = ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${o.width}x${o.height}`, "-r", String(o.fps), "-i", "-"];
  for (const out of o.outputs) {
    args.push("-map_metadata", "-1", "-fflags", "+bitexact", "-flags:v", "+bitexact");
    if (out.format === "gif")
      args.push("-vf", `fps=${Math.min(o.fps, 15)},scale=${Math.min(o.width, 800)}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer`, "-loop", "0", out.path);
    else if (out.format === "mp4")
      args.push("-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-threads", "1", "-movflags", "+faststart", out.path);
    else
      args.push("-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-pix_fmt", o.alpha ? "yuva420p" : "yuv420p", ...o.alpha ? ["-auto-alt-ref", "0"] : [], "-row-mt", "0", "-threads", "1", out.path);
  }
  const ff = spawn("ffmpeg", args, { stdio: ["pipe", "ignore", "pipe"] });
  let err = "";
  ff.stderr.on("data", (d) => err += d);
  const done = new Promise((res) => ff.on("close", (code2) => res(code2 ?? 1)));
  let closed = false;
  ff.stdin.on("error", () => closed = true);
  ff.on("close", () => closed = true);
  for (const f of frames) {
    if (closed)
      break;
    if (!ff.stdin.write(f))
      await Promise.race([new Promise((r) => ff.stdin.once("drain", r)), done]);
  }
  ff.stdin.end();
  const code = await done;
  if (code !== 0)
    throw new Error(`ffmpeg failed: ${err.trim() || `exit ${code}`}`);
  return o.outputs.map((x) => ({ path: x.path, format: x.format }));
}
export {
  PX_PER_IN,
  TEMPLATES,
  assertCovered,
  bezier,
  brandFonts,
  colorsOf,
  compose,
  deckCatalog,
  designOf,
  display,
  drawBar,
  drawCorners,
  drawCube,
  drawFade,
  drawFormats,
  drawGlobe,
  drawGrain,
  drawItem,
  drawLaid,
  drawLoader,
  drawLogo,
  drawMark,
  drawNode,
  drawRules,
  drawSlide,
  drawVideoFrame,
  drawWordmark,
  encode,
  encodePng,
  findItem,
  fit,
  frameOf,
  hasFfmpeg,
  hexPill,
  imageCatalog,
  imageDoc,
  imageSizes,
  imagesToPdf,
  lay,
  layersOf,
  lockupNames,
  logoRatio,
  markRatio,
  merchCatalog,
  merchItems,
  mulberry,
  num,
  pick,
  pictureFrom,
  pixelsOf,
  plain,
  readPicture,
  renderDesign,
  renderItem,
  renderSlide,
  safeOf,
  scratch,
  setFont,
  sizeId,
  sizesOf,
  slideDesign,
  slideTypes,
  smallest,
  suggest,
  surface,
  themeNames,
  toPng,
  toSvg,
  tokenAlpha,
  tokenColor,
  unknown,
  videoCatalog,
  videoFrames,
  videoStill,
  videoTemplates,
  write
};
