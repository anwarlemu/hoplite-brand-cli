import { brandFonts, pixelsOf, scratch, surface, toPng, type Ctx } from './canvas.js';
import { composePlan } from './blocks.js';
import { drawLogo, logoDoc, logoRatio } from './logo.js';
import { colorsOf } from './og.js';
import { hexPill } from './scene.js';
import { assertCovered, drawLaid, lay, plain } from './text.js';
import { bezier, videoDoc } from './video.js';
import type { DesignDoc } from '../design/types.js';

// Two motion pieces the share images do not hold: a figure that counts up (on the site's upload curve) beside its label,
// and a lower third (a name and a role in the hexagon tag, arriving as the lockup does on the site: from 92 percent scale
// and no opacity, on the strong ease-out) on no ground, for laying over a video. Both use the brand's durations and
// curves from brand/assets/video.json; nothing eases in and nothing grows from nothing.

export type MotionPiece = 'stat' | 'lower-third';
export const MOTION: Record<MotionPiece, { description: string; seconds: number; slots: string[]; required: string[] }> = {
	stat: { description: 'A figure counts up to its value on the upload curve, its label under it, inside the rules.', seconds: 4, slots: ['value', 'label'], required: ['value'] },
	'lower-third': { description: 'A name and a role in the hexagon tag over the lower left, on no ground (WebM with alpha), arriving and leaving as the site\'s lockup does.', seconds: 5, slots: ['name', 'role'], required: ['name'] },
};
export const motionPieces = () => Object.keys(MOTION) as MotionPiece[];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** The value at a share of the count: the number in it eased, the words around it kept. */
function counted(value: string, t: number) {
	const m = /(-?\d[\d,]*(?:\.\d+)?)/.exec(value);
	if (!m) return value;
	const target = Number(m[1]!.replace(/,/g, ''));
	const decimals = m[1]!.includes('.') ? m[1]!.split('.')[1]!.length : 0;
	const now = target * t;
	const text = decimals ? now.toFixed(decimals) : Math.round(now).toLocaleString('en-US');
	return value.replace(m[1]!, m[1]!.includes(',') ? text : text.replace(/,/g, ''));
}

/** One frame of a motion piece, as straight RGBA. */
export function motionFrame(piece: MotionPiece, slots: Record<string, string>, w: number, h: number, theme: string, time: number): { rgba: Buffer; png: () => Buffer } {
	const v = videoDoc();
	if (piece === 'stat') {
		const fill = bezier(v.curves.fill)(clamp01((time - 0.2) / 1.2));
		const doc = {
			size: { id: 'custom', width: w, height: h },
			theme,
			seed: 3,
			grid: { cols: 12, rows: 12 },
			layers: {},
			options: {},
			copy: { 'stat.value': counted(slots.value!, fill), ...(slots.label ? { 'stat.label': slots.label } : {}) },
			blocks: [
				{ id: 'rules', type: 'rules', at: { col: 0, row: 0, cols: 12, rows: 10 } },
				{ id: 'stat', type: 'stat', at: { col: 0, row: 2, cols: 10, rows: 6 } },
				{ id: 'logo', type: 'logo', at: { col: 9, row: 10, cols: 3, rows: 2 } },
			],
		} as unknown as DesignDoc;
		const s = surface(w, h);
		composePlan(doc, {}).paint(s.ctx);
		return { rgba: pixelsOf(s).data, png: () => toPng(s, { opaque: true }) };
	}
	// The lower third: in over 0.48 s, held, out over 0.3 s before the end.
	const C = colorsOf(theme);
	const seconds = MOTION['lower-third'].seconds;
	const pop = bezier(v.curves.pop);
	const k = time < seconds - 0.3 ? pop(clamp01(time / 0.48)) : pop(clamp01((seconds - time) / 0.3));
	const s = surface(w, h);
	const ctx: Ctx = s.ctx;
	const fonts = brandFonts();
	const u = h / 1080;
	const name = lay(scratch(8, 8).ctx, slots.name!, { family: fonts.display, weight: 300, size: 56 * u, leading: 1.2, color: C.ink }, w * 0.5);
	const role = slots.role ? lay(scratch(8, 8).ctx, slots.role, { family: fonts.mono, weight: 400, size: 24 * u, tracking: 0.08, leading: 1.4, caps: true, color: C.muted }, w * 0.5) : undefined;
	const lh = 30 * u;
	const pad = 40 * u;
	const th = name.height + (role ? role.height + 8 * u : 0) + lh + pad * 1.6;
	// The tag's points are half its height deep: the words start past them.
	const inset = th * 0.5 + pad * 0.3;
	const tw = Math.max(name.width, role?.width ?? 0, lh * logoRatio()) + inset * 2;
	const x = w * 0.06;
	const y = h - h * 0.1 - th;
	ctx.save();
	ctx.globalAlpha = k;
	ctx.translate(x + tw / 2, y + th / 2);
	ctx.scale(0.92 + 0.08 * k, 0.92 + 0.08 * k);
	ctx.translate(-(x + tw / 2), -(y + th / 2));
	ctx.fillStyle = C.bg;
	hexPill(ctx, x, y, tw, th);
	ctx.fill();
	drawLogo(ctx, x + inset, y + pad * 0.6, lh, C.node, C.ink);
	drawLaid(ctx, name, x + inset, y + pad * 0.6 + lh + 6 * u, name.width);
	if (role) drawLaid(ctx, role, x + inset, y + pad * 0.6 + lh + 6 * u + name.height + 8 * u, role.width);
	ctx.restore();
	void logoDoc;
	return { rgba: pixelsOf(s).data, png: () => toPng(s) };
}

export function checkMotion(piece: MotionPiece, slots: Record<string, string>) {
	const def = MOTION[piece];
	for (const r of def.required) if (!slots[r]?.trim()) throw new Error(`The ${piece} piece needs --${r === 'value' ? 'stat' : r}.`);
	const fonts = brandFonts();
	for (const [k, v] of Object.entries(slots)) assertCovered(plain(v), { family: k === 'role' || k === 'label' ? fonts.mono : fonts.display, caps: k === 'role' || k === 'label' }, k);
}
