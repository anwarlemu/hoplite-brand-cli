import { readFileSync } from 'node:fs';
import { pkgPath } from '../lib/paths.js';
import { brandFonts, scratch, surface, toPng, toRgba, toSvg, tokenAlpha, tokenColor, type Ctx } from './canvas.js';
import { imagesToPdf } from './pdf.js';
import type { DrawnLayer } from './og.js';
import { pick } from './io.js';
import { drawLogo, drawMark, logoDoc, logoRatio, markRatio } from './logo.js';
import { colorsOf, type Colors } from './og.js';
import { fillOf, type Picture } from './picture.js';
import { CUT, drawCorners, drawCube, drawFade, drawGlobe, drawRules, hexPill, type Rect } from './scene.js';
import { drawLaid, fit, lineBoxes, linesText, plain } from './text.js';

// Merch print files (brand/assets/merch.json): each item's trim, bleed and safe area in inches, and layers of the
// lockup, the brand drawings, the dashed rules and words, in inches from the trim. A file is the item at 300 pixels per
// inch with the bleed around it: SVG at physical size (inches on the root) and PNG at the asked dpi. Colors come only
// from the variant. No mockups.

export const PX_PER_IN = 300;

type Box = [number, number, number, number];
/** `without` is the box a layer takes when a slot is empty, so the layout closes up. */
type Layer = { box: Box; without?: Record<string, Box> } & (
	| { type: 'logo'; part: 'full' | 'mark' }
	| { type: 'art'; art: 'globe' | 'dome' | 'cube'; seed: number; picture?: boolean }
	| { type: 'rules' }
	| { type: 'text'; slot: string; size: number; face: 'display' | 'mono'; maxLines?: number }
);

export type MerchItem = { id: string; name: string; size: [number, number]; bleed: number; safe: number; method: string; source: string; cut?: { shape: 'hex' }; variants: string[]; layers: Layer[] };
type Variant = { theme?: string; one?: string; mode?: 'light' | 'dark'; ground: boolean };
type MerchDoc = { dpi: number; slots: Record<string, string>; sample: Record<string, string>; variants: Record<string, Variant>; items: MerchItem[] };

let doc: MerchDoc | undefined;
export const merchDoc = (): MerchDoc => (doc ??= JSON.parse(readFileSync(pkgPath('brand', 'assets', 'merch.json'), 'utf8')) as MerchDoc);
export const merchItems = () => merchDoc().items;
export const findItem = (id: string): MerchItem => {
	const name = pick('item', id, merchItems().map((i) => i.id));
	return merchItems().find((i) => i.id === name)!;
};

export function merchCatalog() {
	return {
		items: merchItems().map((i) => ({
			id: i.id,
			name: i.name,
			trim: { width: i.size[0], height: i.size[1], unit: 'in' },
			bleed: i.bleed,
			safe: i.safe,
			method: i.method,
			variants: i.variants,
			pixels: { width: Math.round((i.size[0] + 2 * i.bleed) * PX_PER_IN), height: Math.round((i.size[1] + 2 * i.bleed) * PX_PER_IN), dpi: PX_PER_IN },
			dieCut: Boolean(i.cut),
			slots: [...new Set(i.layers.flatMap((l) => (l.type === 'text' ? [l.slot] : [])))],
			defaults: merchDoc().slots,
			sample: merchDoc().sample,
			picture: i.layers.some((l) => l.type === 'art' && l.picture),
			source: i.source,
		})),
		variants: Object.entries(merchDoc().variants).map(([id, v]) => ({ id, ...v })),
		note: 'Sizes are common vendor print areas (conventions, not a standard): confirm with the vendor template before ordering.',
	};
}

export type MerchRequest = { variant?: string; slots?: Record<string, string>; sample?: boolean; picture?: Picture | null; guides?: boolean; seed?: number };

/** Colors for a variant: a theme's, or one brand color for everything (the accent keeps the horse orange). */
function variantColors(v: Variant): Colors & { mark: string } {
	if (v.one) {
		const c = tokenColor(v.one, v.mode ?? 'light');
		return { bg: 'rgba(0, 0, 0, 0)', ink: c, muted: c, line: c, grid: tokenAlpha(v.one, 0.85, v.mode ?? 'light'), node: c, dark: v.mode === 'dark', mark: c };
	}
	const c = colorsOf(v.theme!);
	return { ...c, mark: c.node };
}

/** Draws an item on a context in its own pixels (300 per inch, bleed included). */
export function drawItem(ctx: Ctx, item: MerchItem, req: MerchRequest = {}) {
	const variant = pick(`variant for ${item.id}`, req.variant ?? item.variants[0]!, item.variants);
	const v = merchDoc().variants[variant]!;
	const c = variantColors(v);
	const o = item.bleed * PX_PER_IN;
	const W = (item.size[0] + 2 * item.bleed) * PX_PER_IN;
	const H = (item.size[1] + 2 * item.bleed) * PX_PER_IN;
	const takes = new Set(item.layers.flatMap((l) => (l.type === 'text' ? [l.slot] : [])));
	for (const k of Object.keys(req.slots ?? {})) if (!takes.has(k)) throw new Error(`${item.id} does not draw --${k}.${takes.size ? ` It takes ${[...takes].map((s) => `--${s}`).join(', ')}.` : ' It takes no text.'}`);
	if (req.picture && !item.layers.some((l) => l.type === 'art' && l.picture)) throw new Error(`${item.id} holds no picture; --image goes with ${merchItems().filter((i) => i.layers.some((l) => l.type === 'art' && l.picture)).map((i) => i.id).join(', ')}.`);
	const slots: Record<string, string> = { ...merchDoc().slots, ...(req.sample ? merchDoc().sample : {}), ...req.slots };
	const px = (l: Layer): Rect => {
		const gone = Object.keys(l.without ?? {}).find((s) => !slots[s]?.trim());
		const b = gone ? l.without![gone]! : l.box;
		return { x: b[0] * PX_PER_IN + o, y: b[1] * PX_PER_IN + o, w: b[2] * PX_PER_IN, h: b[3] * PX_PER_IN };
	};
	const fonts = brandFonts();
	const layers: DrawnLayer[] = [];
	// A unit here is 1/100 in, so the drawings' strokes and nodes read at print size.
	const u = PX_PER_IN / 100;
	const all: Rect = { x: 0, y: 0, w: W, h: H };
	if (v.ground) {
		ctx.fillStyle = c.bg;
		ctx.fillRect(0, 0, W, H);
	}
	const keep: Rect[] = [];
	const texts: { f: ReturnType<typeof fit>; box: Rect }[] = [];
	for (const l of item.layers) {
		if (l.type === 'logo') keep.push(px(l));
		else if (l.type === 'text') {
			const b = px(l);
			const value = slots[l.slot] ?? '';
			if (!value.trim()) continue;
			const style = l.face === 'mono' ? { family: fonts.mono, weight: 400, size: l.size * PX_PER_IN, tracking: 0.08, leading: 1.4, color: c.ink, caps: true } : { family: fonts.display, weight: 300, size: l.size * PX_PER_IN, tracking: 0, leading: 1.16, color: c.ink, accent: c.node, balance: true };
			const f = fit(scratch(8, 8).ctx, value, style, b.w, l.maxLines ?? 99, l.face === 'mono' ? 0.6 : 0.36, `${item.id} ${l.slot}`, l.face === 'mono' ? Infinity : b.h);
			texts.push({ f, box: b });
			keep.push({ x: b.x, y: b.y, w: f.width, h: f.height });
			const sample = !!req.sample && !req.slots?.[l.slot] && l.slot in merchDoc().sample;
			const drawn = linesText(f).join(' ');
			layers.push({ id: l.slot, kind: 'text', box: { x: b.x, y: b.y, w: f.width, h: f.height }, ink: lineBoxes(f, b.x, b.y, b.w), text: { asked: value, drawn: drawn === plain(value) || (style.caps && drawn === plain(value).toUpperCase()) ? value : drawn, size: f.size, color: c.ink, ground: v.ground ? [c.bg] : [], ...(sample ? { sample: true } : {}), ...(req.slots?.[l.slot] === undefined && !sample ? { own: true } : {}) }, can: {} });
		}
	}
	const hole = v.ground ? c.bg : CUT;
	for (const l of item.layers) {
		if (l.type === 'rules') {
			const b = px(l);
			const inset = Math.min(b.w, b.h) * 0.075;
			ctx.save();
			ctx.translate(b.x, b.y);
			// The rules run through the bleed.
			drawRules(ctx, u, b.w, b.h, { top: inset, left: inset, bottom: b.h - Math.min(b.w, b.h) * 0.14 }, c.grid);
			ctx.restore();
			const lw = 1.1 * u;
			const foot = b.y + b.h - Math.min(b.w, b.h) * 0.14;
			layers.push({ id: 'rules', kind: 'art', box: b, ink: [{ x: b.x, y: b.y + inset - lw / 2, w: b.w, h: lw }, { x: b.x + inset, y: foot - lw / 2, w: b.w - inset, h: lw }, { x: b.x + inset - lw / 2, y: b.y, w: lw, h: b.h }], bleeds: true, can: {} });
		} else if (l.type === 'art') {
			const b = px(l);
			if (l.picture && req.picture) {
				const p = req.picture;
				const inset = 0.6 * PX_PER_IN;
				const r: Rect = { x: b.x + inset * 2.6, y: b.y + inset, w: b.w - inset * 4.2, h: b.h - inset * 2 };
				const k = fillOf(p, r.w, r.h);
				ctx.save();
				ctx.beginPath();
				ctx.rect(r.x, r.y, r.w, r.h);
				ctx.clip();
				ctx.drawImage(p.canvas, r.x + (r.w - p.width * k) / 2, r.y + (r.h - p.height * k) / 2, p.width * k, p.height * k);
				ctx.restore();
				drawCorners(ctx, r, 0.16 * PX_PER_IN, 0.01 * PX_PER_IN, c.ink);
				layers.push({ id: 'picture', kind: 'picture', box: r, can: {} });
				continue;
			}
			const seed = req.seed ?? l.seed;
			const nodeSize = Math.min(b.w, b.h) * 0.025 / u;
			if (l.art === 'dome') {
				// A dome on a ground: it rises to its box's foot and fades into the ground before it.
				const fade = b.h * 0.22;
				ctx.save();
				ctx.beginPath();
				ctx.rect(0, b.y - o, W, b.h + o);
				ctx.clip();
				const r = b.w * 0.46;
				drawGlobe(ctx, { cx: b.x + b.w / 2, cy: b.y + r * 1.04, r, tilt: 26, seed, nodes: 5, nodeSize, ring: true, pole: true }, u, { x: b.x, y: b.y, w: b.w, h: b.h - fade * 0.5 }, c.grid, c.mark, hole, keep);
				drawFade(ctx, { x: 0, y: b.y + b.h - fade, w: W, h: fade }, 'bottom', c.bg);
				ctx.restore();
				layers.push({ id: 'art', kind: 'art', box: b, bleeds: true, can: {} });
			} else if (l.art === 'globe') {
				const R = (Math.min(b.w, b.h) / 2) * 0.98;
				drawGlobe(ctx, { cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: R / 1.035, tilt: 22, seed, nodes: 5, nodeSize, ring: false, pole: false }, u, all, c.grid, c.mark, hole, keep);
				layers.push({ id: 'art', kind: 'art', box: { x: b.x + b.w / 2 - R, y: b.y + b.h / 2 - R, w: R * 2, h: R * 2 }, can: {} });
			} else {
				const size = Math.min(b.w / 2.22, b.h / 2.56) * 0.96;
				const cx = b.x + b.w / 2;
				const cy = b.y + b.h / 2;
				drawCube(ctx, { x: cx, y: cy + size, size, seed, nodes: 4, nodeSize }, u, all, c.grid, c.mark, hole, keep);
				layers.push({ id: 'art', kind: 'art', box: { x: cx - size * 1.11, y: cy - size * 1.28, w: size * 2.22, h: size * 2.56 }, can: {} });
			}
		}
	}
	for (const l of item.layers) {
		if (l.type !== 'logo') continue;
		const b = px(l);
		const ratio = l.part === 'mark' ? markRatio() : logoRatio();
		const h = Math.min(b.h, b.w / ratio);
		const at: Rect = { x: b.x + (b.w - h * ratio) / 2, y: b.y + (b.h - h) / 2, w: h * ratio, h };
		if (l.part === 'mark') drawMark(ctx, at.x, at.y, h, c.mark);
		else drawLogo(ctx, at.x, at.y, h, c.mark, c.ink);
		layers.push({ id: layers.some((x) => x.id === 'logo') ? 'logo-2' : 'logo', kind: 'logo', box: at, logo: { clear: logoDoc().clear * h, min: 0.25 * PX_PER_IN }, can: {} });
	}
	for (const t of texts) drawLaid(ctx, t.f, t.box.x, t.box.y, t.box.w);
	if (req.guides) {
		ctx.save();
		ctx.strokeStyle = tokenColor('orange');
		ctx.lineWidth = 3;
		if (item.bleed) ctx.strokeRect(o, o, item.size[0] * PX_PER_IN, item.size[1] * PX_PER_IN);
		const s = item.safe * PX_PER_IN;
		ctx.setLineDash([18, 12]);
		ctx.strokeRect(o + s, o + s, item.size[0] * PX_PER_IN - 2 * s, item.size[1] * PX_PER_IN - 2 * s);
		ctx.restore();
	}
	return { variant, width: W, height: H, layers };
}

/** The die line (the cutter's CutContour spot path) for an item with a cut: in the SVG only, never printed. */
function cutPath(item: MerchItem): string {
	if (!item.cut) return '';
	const o = item.bleed * PX_PER_IN;
	const w = item.size[0] * PX_PER_IN;
	const h = item.size[1] * PX_PER_IN;
	const p = h / 2;
	const d = `M${o + p} ${o}H${o + w - p}L${o + w} ${o + h / 2}L${o + w - p} ${o + h}H${o + p}L${o} ${o + h / 2}Z`;
	return `<g id="CutContour"><path d="${d}" fill="none" stroke="#FF00FF" stroke-width="3"/></g>`;
}

/** The die line drawn for proofing (guides). */
export function drawCut(ctx: Ctx, item: MerchItem) {
	if (!item.cut) return;
	const o = item.bleed * PX_PER_IN;
	hexPill(ctx, o, o, item.size[0] * PX_PER_IN, item.size[1] * PX_PER_IN);
}

export type MerchRender = { png?: Buffer; svg?: string; pdf?: Buffer; layers: DrawnLayer[]; variant: string; width: number; height: number; widthIn: number; heightIn: number; dpi: number };

/** An item as print files: SVG at physical size (with the die line, if any) and PNG at `dpi` (72 to 600). */
export function renderItem(item: MerchItem, req: MerchRequest & { png?: boolean; svg?: boolean; pdf?: boolean; dpi?: number } = {}): MerchRender {
	const widthIn = item.size[0] + 2 * item.bleed;
	const heightIn = item.size[1] + 2 * item.bleed;
	const W = Math.round(widthIn * PX_PER_IN);
	const H = Math.round(heightIn * PX_PER_IN);
	const dpi = req.dpi ?? PX_PER_IN;
	const out: MerchRender = { layers: [], variant: '', width: Math.round(widthIn * dpi), height: Math.round(heightIn * dpi), widthIn, heightIn, dpi };
	if (req.png !== false || req.pdf) {
		const s = surface(W, H, { scale: dpi / PX_PER_IN });
		({ variant: out.variant, layers: out.layers } = drawItem(s.ctx, item, req));
		if (req.guides && item.cut) {
			s.ctx.save();
			drawCut(s.ctx, item);
			s.ctx.strokeStyle = tokenColor('orange');
			s.ctx.lineWidth = 3;
			s.ctx.stroke();
			s.ctx.restore();
		}
		if (req.png !== false) out.png = toPng(s, { dpi });
		if (req.pdf) out.pdf = imagesToPdf([toRgba(s)], widthIn * 72);
	}
	if (req.svg) {
		const s = surface(W, H, { svg: true });
		({ variant: out.variant, layers: out.layers } = drawItem(s.ctx, item, req));
		out.svg = toSvg(s, { widthIn, heightIn }).replace(/<\/svg>\s*$/, `${cutPath(item)}</svg>\n`);
	}
	return out;
}
