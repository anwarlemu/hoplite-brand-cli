import { createCanvas, SvgExportFlag, type Canvas, type Path2D } from '@napi-rs/canvas';
import type { Ctx } from './canvas.js';
import { encodePng } from './png.js';

// A small recording context: it takes the canvas calls the brand's drawings make (paths, arcs, fills, dashed strokes,
// text, gradients, pictures, clips) and writes them as SVG elements, so a dashed line stays one <path> with
// stroke-dasharray instead of hundreds of filled dash shapes. The file stays small and every line, dash pattern and
// node is editable in Figma or Illustrator. Text is written as outlines (through Skia), so the file needs no fonts.

type Matrix = [number, number, number, number, number, number];
type Gradient = { id: string; addColorStop(at: number, color: string): void };
type Style = { fillStyle: string | Gradient; strokeStyle: string; lineWidth: number; lineCap: string; lineJoin: string; globalAlpha: number; dash: number[]; lineDashOffset: number; font: string; letterSpacing: string; textAlign: string; textBaseline: string; m: Matrix; clip?: string };
const r2 = (n: number) => {
	const v = Math.round(n * 100) / 100;
	return Object.is(v, -0) ? '0' : String(v);
};
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** Splits a CSS color into an SVG paint and its opacity. */
function paint(c: string): [string, number] {
	const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+))?\s*\)$/.exec(c);
	if (!m) return [c, 1];
	const hex = `#${[m[1], m[2], m[3]].map((n) => Math.round(Number(n)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
	return [hex, m[4] === undefined ? 1 : Number(m[4])];
}

export class SvgRecorder {
	private style: Style = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, dash: [], lineDashOffset: 0, font: '10px sans-serif', letterSpacing: '0px', textAlign: 'left', textBaseline: 'alphabetic', m: IDENTITY };
	private stack: Style[] = [];
	private d = '';
	private out: string[] = [];
	private defs: string[] = [];
	private ids = 0;
	private probe = createCanvas(8, 8).getContext('2d');
	constructor(readonly width: number, readonly height: number) {}
	get fillStyle() { return this.style.fillStyle; }
	set fillStyle(v: string | Gradient) { this.style.fillStyle = v; }
	get strokeStyle() { return this.style.strokeStyle; }
	set strokeStyle(v: string) { this.style.strokeStyle = v; }
	get lineWidth() { return this.style.lineWidth; }
	set lineWidth(v: number) { this.style.lineWidth = v; }
	get lineCap() { return this.style.lineCap; }
	set lineCap(v: string) { this.style.lineCap = v; }
	get lineJoin() { return this.style.lineJoin; }
	set lineJoin(v: string) { this.style.lineJoin = v; }
	get globalAlpha() { return this.style.globalAlpha; }
	set globalAlpha(v: number) { this.style.globalAlpha = v; }
	get lineDashOffset() { return this.style.lineDashOffset; }
	set lineDashOffset(v: number) { this.style.lineDashOffset = v; }
	get font() { return this.style.font; }
	set font(v: string) { this.style.font = v; }
	get letterSpacing() { return this.style.letterSpacing; }
	set letterSpacing(v: string) { this.style.letterSpacing = v; }
	get textAlign() { return this.style.textAlign; }
	set textAlign(v: string) { this.style.textAlign = v; }
	get textBaseline() { return this.style.textBaseline; }
	set textBaseline(v: string) { this.style.textBaseline = v; }
	imageSmoothingQuality = 'high';
	setLineDash(d: number[]) { this.style.dash = [...d]; }
	save() { this.stack.push({ ...this.style, dash: [...this.style.dash] }); }
	restore() { this.style = this.stack.pop() ?? this.style; }
	translate(x: number, y: number) { this.by([1, 0, 0, 1, x, y]); }
	scale(x: number, y: number) { this.by([x, 0, 0, y, 0, 0]); }
	private by([a, b, c, d, e, f]: Matrix) {
		const [A, B, C, D, E, F] = this.style.m;
		this.style.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
	}
	beginPath() { this.d = ''; }
	moveTo(x: number, y: number) { this.d += `M${r2(x)} ${r2(y)}`; }
	lineTo(x: number, y: number) { this.d += `L${r2(x)} ${r2(y)}`; }
	closePath() { this.d += 'Z'; }
	rect(x: number, y: number, w: number, h: number) { this.d += `M${r2(x)} ${r2(y)}h${r2(w)}v${r2(h)}h${r2(-w)}Z`; }
	arc(cx: number, cy: number, r: number, a0: number, a1: number) {
		if (Math.abs(a1 - a0) >= Math.PI * 2 - 1e-9) {
			this.d += `M${r2(cx + r)} ${r2(cy)}A${r2(r)} ${r2(r)} 0 1 1 ${r2(cx - r)} ${r2(cy)}A${r2(r)} ${r2(r)} 0 1 1 ${r2(cx + r)} ${r2(cy)}`;
			return;
		}
		const x0 = cx + r * Math.cos(a0);
		const y0 = cy + r * Math.sin(a0);
		const x1 = cx + r * Math.cos(a1);
		const y1 = cy + r * Math.sin(a1);
		this.d += `${this.d ? 'L' : 'M'}${r2(x0)} ${r2(y0)}A${r2(r)} ${r2(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}`;
	}
	clip() {
		const id = `clip${++this.ids}`;
		this.defs.push(`<clipPath id="${id}"><path d="${this.d}"${this.transform()}/></clipPath>`);
		this.style.clip = id;
		this.d = '';
	}
	createLinearGradient(x0: number, y0: number, x1: number, y1: number): Gradient {
		const id = `fade${++this.ids}`;
		const stops: string[] = [];
		const at = this.defs.length;
		const write = () => (this.defs[at] = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r2(x0)}" y1="${r2(y0)}" x2="${r2(x1)}" y2="${r2(y1)}">${stops.join('')}</linearGradient>`);
		this.defs.push('');
		write();
		return {
			id,
			addColorStop(offset: number, color: string) {
				const [c, a] = paint(color);
				stops.push(`<stop offset="${offset}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`);
				write();
			},
		};
	}
	/** Fades out what is drawn so far over a box (a mask): where the gradient is whole, the drawing is gone. */
	erase(r: { x: number; y: number; w: number; h: number }, g: Gradient) {
		const id = `mask${++this.ids}`;
		this.defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${this.width}" height="${this.height}"><rect width="${this.width}" height="${this.height}" fill="#FFFFFF"/><rect x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.w)}" height="${r2(r.h)}" fill="url(#${g.id})"/></mask>`);
		this.out = [`<g mask="url(#${id})">\n${this.out.join('\n')}\n</g>`];
	}
	fillRect(x: number, y: number, w: number, h: number) {
		this.put(`<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"${this.fillAttrs()}`);
	}
	/** Fills the current path, or a Path2D. */
	fill(a?: string | Path2D, b?: string) {
		const rule = typeof a === 'string' ? a : b;
		const d = a && typeof a !== 'string' ? a.toSVGString() : this.d;
		if (d) this.put(`<path d="${d}"${rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}${this.fillAttrs()}`);
	}
	stroke() {
		if (!this.d) return;
		const [c, a] = paint(this.style.strokeStyle);
		const s = this.style;
		const dash = s.dash.length ? ` stroke-dasharray="${s.dash.map(r2).join(' ')}"${s.lineDashOffset ? ` stroke-dashoffset="${r2(s.lineDashOffset)}"` : ''}` : '';
		this.put(`<path d="${this.d}" fill="none" stroke="${c}" stroke-width="${r2(s.lineWidth)}"${s.lineCap !== 'butt' ? ` stroke-linecap="${s.lineCap}"` : ''}${s.lineJoin !== 'miter' ? ` stroke-linejoin="${s.lineJoin}"` : ''}${dash}${this.op(a)}`);
	}
	strokeRect(x: number, y: number, w: number, h: number) {
		this.beginPath();
		this.rect(x, y, w, h);
		this.stroke();
	}
	measureText(text: string) {
		this.probe.font = this.style.font;
		this.probe.letterSpacing = this.style.letterSpacing;
		return this.probe.measureText(text);
	}
	/** Text as outlines, drawn by Skia at the same place. */
	fillText(text: string, x: number, y: number) {
		if (!text.trim()) return;
		const w = this.measureText(text).width;
		const size = Number(/([\d.]+)px/.exec(this.style.font)?.[1] ?? 10);
		const cv = createCanvas(Math.ceil(w * 2 + size * 4), Math.ceil(size * 4), SvgExportFlag.ConvertTextToPaths);
		const c = cv.getContext('2d');
		c.font = this.style.font;
		c.letterSpacing = this.style.letterSpacing;
		c.textAlign = this.style.textAlign as 'left';
		c.textBaseline = this.style.textBaseline as 'alphabetic';
		const ox = w + size * 2;
		const oy = size * 2;
		c.fillText(text, ox, oy);
		const d = [...cv.getContent().toString('utf8').matchAll(/ d="([^"]*)"/g)].map((m) => shift(m[1]!, x - ox, y - oy)).join('');
		if (d) this.put(`<path d="${d}"${this.fillAttrs()}`);
	}
	drawImage(img: Canvas, x: number, y: number, w: number, h: number) {
		const px = img.getContext('2d').getImageData(0, 0, img.width, img.height);
		const png = encodePng(Buffer.from(px.data.buffer, px.data.byteOffset, px.data.byteLength), img.width, img.height, 4);
		this.put(`<image x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" preserveAspectRatio="none" href="data:image/png;base64,${png.toString('base64')}"${this.op(1)}`);
	}
	private fillAttrs() {
		const f = this.style.fillStyle;
		if (typeof f !== 'string') return ` fill="url(#${f.id})"${this.op(1)}`;
		const [c, a] = paint(f);
		return ` fill="${c}"${this.op(a)}`;
	}
	private transform() {
		const m = this.style.m;
		return m.every((v, i) => v === IDENTITY[i]) ? '' : ` transform="matrix(${m.map((v) => String(Math.round(v * 1e5) / 1e5)).join(' ')})"`;
	}
	private put(open: string) {
		const el = `${open}${this.transform()}/>`;
		this.out.push(this.style.clip ? `<g clip-path="url(#${this.style.clip})">${el}</g>` : el);
	}
	private op(a: number) {
		const o = a * this.style.globalAlpha;
		return o < 0.999 ? ` opacity="${Math.round(o * 1000) / 1000}"` : '';
	}
	toString(physical?: { widthIn: number; heightIn: number }) {
		const root = physical ? `width="${physical.widthIn}in" height="${physical.heightIn}in"` : `width="${this.width}" height="${this.height}"`;
		return `<svg xmlns="http://www.w3.org/2000/svg" ${root} viewBox="0 0 ${this.width} ${this.height}">\n${this.defs.length ? `<defs>${this.defs.join('')}</defs>\n` : ''}${this.out.join('\n')}\n</svg>\n`;
	}
	/** The recorder typed as a canvas context for the drawing functions (only the calls above are used). */
	get ctx(): Ctx {
		return this as unknown as Ctx;
	}
}

/** An absolute path moved by (dx, dy), its numbers to 0.01 px. Skia writes text as absolute M, L, H, V, Q, C and Z. */
function shift(d: string, dx: number, dy: number): string {
	return (d.match(/[A-Za-z][^A-Za-z]*/g) ?? [])
		.map((seg) => {
			const cmd = seg[0]!;
			const nums = (seg.slice(1).match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []).map(Number);
			return cmd + nums.map((n, i) => r2(cmd === 'H' ? n + dx : cmd === 'V' ? n + dy : n + (i % 2 ? dy : dx))).join(' ');
		})
		.join('');
}
