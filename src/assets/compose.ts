import { brandFonts, scratch, tokenAlpha, type Ctx, type Fonts } from './canvas.js';
import { drawLogo, drawMark, logoDoc, logoRatio, markRatio } from './logo.js';
import { colorsOf, frameOf, imageDoc, unitOf, type Anchor, type Colors, type Design, type DrawnLayer, type LayerEdit, type Layout, type Rect, type SizeDoc } from './og.js';
import { fillOf, type Picture } from './picture.js';
import { drawBar, drawCorners, drawCube, drawFade, drawGlobe, drawGrain, drawNode, drawRules, hexPill, type Motion } from './scene.js';
import { assertCovered, drawLaid, lay, lineBoxes, linesText, plain, type Laid, type TextStyle } from './text.js';

// A design laid out, then painted. The layout measures every word first, gives the drawing the room the words leave
// (a dome drops, a cube or a globe is sized to stay whole), and steps the type down to its smallest readable size only
// when the drawing is already at its smallest; copy that still does not fit is refused, never cut. Layer edits are part
// of the layout, so a bigger headline wraps again and the drawing moves out of its way.

/** What a layer may be changed by. */
type Can = DrawnLayer['can'];
export type Pictures = { picture?: Picture | null; partner?: Picture | null };
export type PaintOpts = { svg?: boolean; motion?: Motion & { progress?: number; logo?: { alpha: number; scale: number } } };
export type Plan = { layers: DrawnLayer[]; paint(ctx: Ctx, opts?: PaintOpts): void; frame: { w: number; h: number }; logo?: Rect; notes?: string[] };

/** A block of copy in the stack of words. */
export type Block = { id: string; slot?: string; text: string; raw?: string; face: 'display' | 'mono' | 'tag' | 'bullet'; pref: number; min: number; gap: number; muted?: boolean; measure?: number; align?: 'left' | 'center'; leading?: number; sample?: boolean };
type Placed = { b: Block; l: Laid; x: number; y: number; w: number; box: Rect; tag?: Rect; node?: { x: number; y: number; r: number } };
type Stack = { items: Placed[]; x: number; y: number; w: number; h: number };
type Base = { sizes: Record<string, number> };

const bottomOf = (r: Rect) => r.y + r.h;
const rightOf = (r: Rect) => r.x + r.w;
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });
const meet = (a: Rect, b: Rect) => a.x < rightOf(b) - 0.01 && rightOf(a) > b.x + 0.01 && a.y < bottomOf(b) - 0.01 && bottomOf(a) > b.y + 0.01;
export const union = (rs: Rect[]): Rect => {
	const x = Math.min(...rs.map((r) => r.x));
	const y = Math.min(...rs.map((r) => r.y));
	return { x, y, w: Math.max(...rs.map(rightOf)) - x, h: Math.max(...rs.map(bottomOf)) - y };
};

/** The part of a size the words, the logo and the key art stay inside, and the boxes a platform draws over. */
export function safeOf(d: Pick<Design, 'size' | 'w' | 'h'>): { area: Rect; avoid: Rect[]; circle: boolean; approximate: boolean } {
	const { w: W, h: H } = frameOf(d);
	const s = imageDoc().sizes[d.size];
	const [t, r, b, l] = s?.safe ?? [0, 0, 0, 0];
	const avoid = [s?.profile, s?.corner].filter((x): x is [number, number, number, number] => !!x).map(([x, y, w, h]) => ({ x, y, w, h }));
	if (s?.circle) {
		const side = Math.min(W, H) * Math.SQRT1_2;
		return { area: { x: (W - side) / 2, y: (H - side) / 2, w: side, h: side }, avoid, circle: true, approximate: false };
	}
	return { area: { x: l, y: t, w: W - l - r, h: H - t - b }, avoid, circle: false, approximate: /approximate/i.test(s?.note ?? '') };
}

/** The smallest readable text at a size: 9.5 px at the width the image is usually seen at. */
export function smallest(d: Pick<Design, 'size' | 'w' | 'h'> & { shown?: number }): number {
	const { w: W, h: H } = frameOf(d);
	const s: Partial<SizeDoc> = imageDoc().sizes[d.size] ?? {};
	const shown = d.shown ?? s.shown ?? Math.min(W, W / H >= 4 ? Math.max(600, W / 2) : W / H >= 1.2 ? 600 : 400);
	return Math.max(11, (9.5 * W) / shown);
}

/** The lockup's smallest height on a canvas (brand/assets/logo.json). */
export const logoMin = (W: number, stageH: number, mark = false) => Math.min(((mark ? logoDoc().markMin : logoDoc().min) * W) / 1200, stageH * 0.115);
const logoClear = (h: number) => logoDoc().clear * h;

const OPTIONAL_LOGO: Layout[] = ['horizon', 'banner'];
const CENTERED: Layout[] = ['horizon', 'logo', 'partner'];
const FOOTLINE: Layout[] = ['horizon', 'logo', 'partner'];
const CORNERS: Anchor[] = ['bottom-right', 'top-right', 'top-left', 'bottom-left'];

/** Every layer a layout can draw and what each can do (the manifest and `design` read this). */
export function layersOf(layout: Layout, blocks: string[], picture: boolean, lead = 'headline'): { id: string; can: Can }[] {
	const out: { id: string; can: Can }[] = [];
	out.push({ id: 'logo', can: logoCan(layout) });
	const foot = (id: string) => id.startsWith('foot-') || id === 'number';
	for (const id of blocks.filter((b) => !foot(b))) out.push({ id, can: textCan(layout, id, lead) });
	if (layout !== 'plain') out.push({ id: layout === 'loader' ? 'loader' : 'art', can: artCan(layout) });
	// The foot line last: it is the brand's address more often than the person's words.
	for (const id of blocks.filter(foot)) out.push({ id, can: textCan(layout, id, lead) });
	if (picture && layout !== 'plain') out.push({ id: 'picture', can: { move: true, scale: [0.5, 1.2], hide: false } });
	if (!FOOTLINE.includes(layout)) out.push({ id: 'rules', can: { hide: true } });
	return out;
}
const logoCan = (layout: Layout): Can => (layout === 'logo' ? { move: true, scale: [0.5, 1.3], anchors: ['top', 'top-left', 'top-right'] } : layout === 'partner' ? { move: true, scale: [0.6, 1.5] } : layout === 'horizon' ? { move: true, scale: [0.8, 2], anchors: ['top', 'top-left', 'top-right'], hide: true } : { move: true, scale: [0.8, 2], anchors: CORNERS, hide: true });
const stackAnchors = (layout: Layout): Anchor[] => (layout === 'globe' || layout === 'loader' || layout === 'plain' ? ['top-left', 'top', 'top-right'] : layout === 'cube' ? ['top-left', 'left', 'bottom-left', 'top-right', 'right', 'bottom-right'] : layout === 'banner' ? ['right', 'left', 'top-left', 'bottom-left', 'top-right', 'bottom-right'] : ['top', 'top-left', 'top-right']);
const LEADS = ['headline', 'quote', 'stat'];
const textCan = (layout: Layout, id: string, lead: string): Can => {
	if (id === 'loader-label') return { move: true, hide: true };
	if (id === 'partner-name' || id === 'progress') return {};
	if (id.startsWith('foot-') || id === 'number') return { move: true, hide: true, scale: [1, 1.6] };
	if (LEADS.includes(id)) return { move: true, scale: [0.5, 2], align: true, ...(id === lead ? { anchors: stackAnchors(layout) } : {}), hide: id === 'headline' };
	return { move: true, scale: [id.startsWith('item-') ? 0.7 : 1, 2], align: id !== 'badge', hide: true };
};
const artCan = (layout: Layout): Can => (layout === 'loader' ? { move: true, scale: [0.7, 1.5] } : layout === 'cube' || layout === 'banner' ? { move: true, scale: [0.5, 1.15], anchors: layout === 'cube' ? ['right', 'left'] : ['left', 'right'], hide: true } : { move: true, scale: [0.5, 1.5], hide: true });

const KNOWN = /^(logo|art|loader|picture|rules|badge|headline|body|note2|number|foot-left|foot-right|loader-label|progress|partner-name|partner|stat|quote|attribution|item-[1-6])$/;

class TooLong extends Error {}

/** Lays a design out (with its layer edits) and returns its layers and how to paint it. */
export function compose(d: Design, pics: Pictures = {}): Plan {
	const base = settle({ ...d, edits: {} }, pics);
	const edits = Object.fromEntries(Object.entries(d.edits ?? {}).filter(([, e]) => Object.keys(e).length));
	if (!Object.keys(edits).length) return base.plan;
	// A header and a horizon hold the lockup only where it is asked for (anchored).
	const optional = (id: string) => id === 'logo' && !base.plan.logo && OPTIONAL_LOGO.includes(d.layout) && (!!edits.logo?.anchor || edits.logo?.hidden === false);
	if (edits.logo && !base.plan.logo && OPTIONAL_LOGO.includes(d.layout) && !edits.logo.anchor && edits.logo.hidden === undefined) throw new Error(`The ${d.template} template draws no lockup of its own; show one first (logo.hidden=false, or logo.anchor: ${logoCan(d.layout).anchors!.join(', ')}).`);
	// An edit to a layer this copy does not draw (a note that was taken out) waits for it; a name no design has is a slip.
	for (const id of Object.keys(edits)) if (!optional(id) && !base.plan.layers.some((l) => l.id === id)) {
		if (!KNOWN.test(id)) throw new Error(`This design draws no "${id}" layer. Its layers: ${base.plan.layers.map((l) => l.id).join(', ')}.`);
		delete edits[id];
	}
	if (!Object.keys(edits).length) return base.plan;
	for (const [id, e] of Object.entries(edits)) checkEdit({ id, can: canOf(d.layout, d.lead, base.plan.layers.find((l) => l.id === id) ?? { id, kind: 'logo', can: {} }) }, e);
	return settle({ ...d, edits }, pics, base.base).plan;
}

/** What a layer may be changed by in its layout, before the copy narrows it. */
const canOf = (layout: Layout, lead: string, l: Pick<DrawnLayer, 'id' | 'kind' | 'can'>): Can => (l.id === 'logo' ? logoCan(layout) : l.kind === 'text' ? textCan(layout, l.id, lead) : l.can);

function checkEdit(l: Pick<DrawnLayer, 'id' | 'can'>, e: LayerEdit) {
	if ((e.dx || e.dy) && !l.can.move) throw new Error(`The ${l.id} layer does not move.`);
	if (e.scale !== undefined && e.scale !== 1) {
		if (!l.can.scale) throw new Error(`The ${l.id} layer keeps its size.`);
		if (e.scale < l.can.scale[0] - 1e-6 || e.scale > l.can.scale[1] + 1e-6) throw new Error(`${l.id}.scale takes ${l.can.scale[0]} to ${l.can.scale[1]} here, not ${e.scale}.`);
	}
	if (e.anchor && !l.can.anchors?.includes(e.anchor)) throw new Error(l.can.anchors ? `${l.id}.anchor takes ${l.can.anchors.join(', ')} here, not ${e.anchor}.` : `The ${l.id} layer is not anchored.`);
	if (e.align && !l.can.align) throw new Error(`The ${l.id} layer has no alignment.`);
	if (e.hidden && !l.can.hide) throw new Error(`The ${l.id} layer cannot be hidden.`);
}

/** The largest type that fits, or an error naming the copy to shorten and by how much. */
function settle(d: Design, pics: Pictures, base?: Base): { plan: Plan; base: Base } {
	const found = search(d, pics, base);
	if (found) return found;
	const fixed = Object.entries(d.edits).filter(([, e]) => (e.scale ?? 1) > 1);
	if (base && fixed.length) {
		for (const [id, e] of fixed)
			for (let k = (e.scale ?? 1) - 0.05; k >= 1 - 1e-9; k -= 0.05) {
				const t = search({ ...d, edits: { ...d.edits, [id]: { ...e, scale: k } } }, pics, base);
				// Met as far as it fits, and said so.
				if (t && k > 1 + 1e-6) return { ...t, plan: { ...t.plan, notes: [`the ${id} grew ${Math.round((k - 1) * 100)}%, the most that fits here, not ${Math.round(((e.scale ?? 1) - 1) * 100)}%`] } };
				if (t) throw new TooLong(`${id}.scale ${e.scale} does not fit here with everything else whole; it is as large as it can be.`);
			}
		throw new TooLong(`${fixed.map(([id, e]) => `${id}.scale ${e.scale}`).join(' and ')} does not fit here with everything else whole.`);
	}
	const texts = d.blocks.filter((b) => b.text.trim());
	const longest = texts.reduce((a, b) => (plain(b.text).length * b.min > plain(a.text).length * a.min ? b : a), texts[0]!);
	if (!longest) throw new TooLong('This design does not fit its size.');
	const where = `${d.template} at ${d.size === 'custom' ? `${d.w} by ${d.h}` : d.size}`;
	// One block at a time, shorter: how much of it fits with the rest.
	for (const b of [longest, ...texts.filter((x) => x !== longest)]) {
		const words = plain(b.text).split(' ');
		const tryWith = (n: number) => !!search({ ...d, blocks: d.blocks.map((x) => (x === b ? { ...x, text: words.slice(0, n).join(' ') } : x)) }, pics, base);
		if (words.length < 2 || !tryWith(1)) continue;
		let lo = 1;
		let hi = words.length;
		while (hi - lo > 1) {
			const mid = (lo + hi) >> 1;
			if (tryWith(mid)) lo = mid;
			else hi = mid;
		}
		throw new TooLong(`The ${b.id} is too long for ${where}: ${words.join(' ').length} characters, and about ${words.slice(0, lo).join(' ').length} fit with the rest. Shorten it${texts.length > 1 ? `, drop ${texts.filter((x) => x !== b).map((x) => x.id).join(' or ')}` : ''}, or use a larger size.`);
	}
	for (const b of [...texts].reverse()) if (texts.length > 1 && search({ ...d, blocks: d.blocks.filter((x) => x !== b) }, pics, base)) throw new TooLong(`The copy is too long for ${where}: without the ${b.id} the rest fits. Drop it, shorten it or use a larger size.`);
	const widest = texts.flatMap((b) => plain(b.text).split(' ').map((w) => ({ w, b }))).reduce((a, x) => (x.w.length * x.b.min > a.w.length * a.b.min ? x : a));
	throw new TooLong(`The ${widest.b.id} does not fit ${where}${widest.w.length > 14 ? `: "${widest.w}" is wider than its column at the smallest readable size` : ` with the rest (${texts.map((b) => b.id).join(', ')})`}. Shorten it or use a larger size.`);
}

function search(d: Design, pics: Pictures, base?: Base, loose = false): { plan: Plan; base: Base } | null {
	const modes = modesOf(d);
	// On a banner the words start larger than the tool's own size and step down only when the drawing would lose its room.
	const { area } = safeOf(d);
	const grow = area.w / area.h >= 2.3 && d.layout !== 'logo' ? 1.4 : 1;
	for (let s = grow; s > 0.28; s -= 0.04) for (const mode of modes) for (const wide of [0, 1, 2]) {
		const r = layout(d, pics, { s: Math.round(s * 100) / 100, mode, wide, loose }, base);
		if (r) return r;
	}
	// Words a person moved may sit anywhere (the check says where they may not); the layout is looked for first.
	return !loose && (Object.values(d.edits).some((e) => e.dx || e.dy) || Object.keys(d.place).length > 0) ? search(d, pics, base, true) : null;
}

/** On a size with a profile picture lower left: words above it, or the whole layout beside it. */
function modesOf(d: Design): ('whole' | 'above' | 'beside')[] {
	const p = imageDoc().sizes[d.size]?.profile;
	if (!p || CENTERED.includes(d.layout)) return ['whole'];
	const { area } = safeOf(d);
	if ((d.layout === 'globe' || d.layout === 'cube') && (p[1] - area.y) / area.h > 0.5) return ['above', 'beside'];
	return ['beside'];
}

type Try = { s: number; mode: 'whole' | 'above' | 'beside'; wide: number; loose: boolean };

let probe: Ctx | undefined;

function layout(d: Design, pics: Pictures, t: Try, base?: Base): { plan: Plan; base: Base } | null {
	const fonts = brandFonts();
	const m = (probe ??= scratch(8, 8).ctx);
	const { w: W, h: H } = frameOf(d);
	const u = unitOf(d);
	const C = colorsOf(d.theme);
	const E = (id: string): LayerEdit => d.edits[id] ?? {};
	const small = smallest(d);
	const safe = safeOf(d);
	const profile = imageDoc().sizes[d.size]?.profile;
	const corner = imageDoc().sizes[d.size]?.corner;
	const S: Rect = { ...safe.area };
	if (t.mode === 'beside' && profile) {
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
	const ruleTop = rulesAt && d.layout !== 'banner' && d.layout !== 'loader' ? true : rulesAt && d.layout === 'loader';
	const ruleLeft = ruleTop;

	// The logo.
	const mark = safe.circle;
	const centerLogo = d.layout === 'logo' || d.layout === 'partner';
	const minLock = logoMin(W, S.h, mark);
	const partnerOn = d.layout === 'partner';
	let lockH = 0;
	const le = E('logo');
	const logoOn = d.logo && !le.hidden && (!OPTIONAL_LOGO.includes(d.layout) || !!le.anchor || le.hidden === false);
	if (d.layout === 'logo') {
		const lw = mark ? S.w * 0.86 : (portrait ? 0.62 : 0.4) * S.w;
		lockH = Math.min(lw / (mark ? markRatio() : logoRatio()), S.h * (mark ? 1 : banner ? 0.3 : 0.26));
	} else if (d.layout === 'partner') lockH = portrait ? S.w * 0.075 : Math.max(S.h * 0.1, minLock);
	else lockH = Math.max(minLock, portrait ? S.w * 0.036 : S.h * 0.052);
	lockH *= le.scale ?? 1;
	if (logoOn && lockH < minLock - 0.01) lockH = minLock;
	const inset = portrait ? S.w * 0.059 : min * 0.075;
	const foot = Math.max(portrait ? S.h * (S.h > S.w * 1.2 ? 0.08 : 0.1) : S.h * 0.14, rulesAt && (logoOn || d.layout === 'plain') ? lockH * (1 + 2 * logoDoc().clear) + 4 * u : small * 2.2);
	const pad = portrait ? S.w * 0.045 : inset * 0.75;
	const marginR = portrait ? S.w * 0.045 : Math.max(inset, S.w * 0.03);
	const footY = rulesAt ? S.y + S.h - foot : S.y + S.h;
	const ri = { x: ruleLeft ? S.x + inset : S.x, y: ruleTop ? S.y + inset : S.y };
	const x0 = rulesAt ? (ruleLeft ? ri.x + pad : S.x + Math.max(inset, marginR)) : S.x + Math.max(W * 0.05, small);
	const x1 = S.x + S.w - (rulesAt ? marginR : Math.max(W * 0.05, small));
	const y0 = ruleTop ? ri.y + Math.max(pad * 0.75, small * 0.8) : S.y + Math.max(inset, small);

	// The foot line, at the foot of the stage.
	const footTexts: { id: string; l: Laid; x: number; y: number; w: number; text: string }[] = [];
	let footTop = footY;
	if (FOOTLINE.includes(d.layout) && !mark) {
		const fx0 = profile ? profile[0] + profile[2] + W * 0.012 : x0;
		const fx1 = corner && bottomOf(S) > corner[1] ? corner[0] - W * 0.01 : x1;
		const right = d.copy['foot-right']?.trim() ? (['foot-right', d.copy['foot-right']] as const) : undefined;
		const left = (d.copy['foot-left'] ?? imageDoc().foot.left).trim();
		const num = d.copy.number?.trim();
		const row = [left && !E('foot-left').hidden ? (['foot-left', left, 'left'] as const) : undefined, right && !E('foot-right').hidden ? ([...right, 'right'] as const) : undefined, num && !E('number').hidden ? (['number', num, right ? 'center' : 'right'] as const) : undefined].filter((r) => !!r);
		const each = row.length > 1 ? (fx1 - fx0 - gap * (row.length - 1)) / row.length : fx1 - fx0;
		const bottom = S.y + S.h - Math.max(portrait ? S.w * 0.05 : S.h * 0.06, small * 0.9);
		// Beside a profile picture, one line alone sits in the middle, under the centered words.
		for (const [id, text, at] of row) {
			const side = profile && row.length === 1 ? 'center' : at;
			const size = small * (E(id).scale ?? 1);
			let l: ReturnType<typeof lay> | undefined;
			for (const tracking of [0.26, 0.18, 0.08]) {
				l = lay(m, text, { family: fonts.mono, weight: 400, size, tracking, leading: 1.5, caps: true, color: C.ink, align: side }, row.length > 1 && tracking > 0.08 ? Math.max(each, 1) : each);
				if (!l.overflow && l.lines.length === 1) break;
			}
			assertCovered(plain(text), { family: fonts.mono, caps: true }, id);
			if (l!.overflow || l!.lines.length > 2) return null;
			// A right-aligned line ends at its last letter, not after that letter's tracking.
			const tail = side === 'right' ? (l!.style.tracking ?? 0) * size : 0;
			const w = l!.width;
			const x = side === 'left' ? fx0 : side === 'right' ? fx1 - w + tail : S.x + S.w / 2 - (w - ((l!.style.tracking ?? 0) * size)) / 2;
			footTexts.push({ id, l: l!, x: x + (E(id).dx ?? 0) * W, y: bottom - l!.height + (E(id).dy ?? 0) * H, w, text });
		}
		if (footTexts.length) footTop = Math.min(...footTexts.map((f) => bottom - f.l.height)) - gap * 0.8;
	}
	// The number sits in the band under the rule, across from the lockup.
	const logoLeft = le.anchor === 'bottom-left';
	if (rulesAt && d.copy.number?.trim() && !E('number').hidden && d.numberAt !== 'stack') {
		const id = 'number';
		const size = small * (E(id).scale ?? 1);
		assertCovered(plain(d.copy.number), { family: fonts.mono, caps: true }, id);
		const l = lay(m, d.copy.number, { family: fonts.mono, weight: 400, size, tracking: 0.08, leading: 1.5, caps: true, color: C.ink }, S.w * 0.4);
		if (l.overflow || l.lines.length > 1) return null;
		const fx0 = profile && t.mode !== 'beside' ? profile[0] + profile[2] + W * 0.012 : x0;
		footTexts.push({ id, l, x: (logoLeft || (d.layout === 'banner' && !E(d.lead).anchor?.includes('left') && E('art').anchor !== 'right' && le.anchor !== 'bottom-right') ? (corner && bottomOf(S) > corner[1] ? Math.min(x1, corner[0] - gap) : x1) - l.width : fx0) + (E(id).dx ?? 0) * W, y: footY + (S.y + S.h - footY - l.height) / 2 + (E(id).dy ?? 0) * H, w: l.width, text: d.copy.number });
	}

	const partner = partnerOn ? partnerRow(m, d, pics.partner ?? null, lockH, fonts) : null;
	let logo: Rect | null = null;
	if (logoOn) {
		const lw = partner ? partner.total : lockH * (mark ? markRatio() : logoRatio());
		if (partner && lw > x1 - x0) {
			lockH = Math.max(minLock, lockH * ((x1 - x0) / lw));
			const again = partnerRow(m, d, pics.partner ?? null, lockH, fonts);
			if (again.total > x1 - x0 + 0.5) return null;
			Object.assign(partner, again);
		}
		const w = partner ? partner.total : lw;
		const cl = logoClear(lockH);
		let x: number;
		let y: number;
		const a = le.anchor ?? (d.layout === 'horizon' ? 'top' : undefined);
		if (mark) [x, y] = [W / 2 - w / 2, H / 2 - lockH / 2];
		else if (centerLogo) {
			const top = S.y + Math.max(cl, S.h * (d.layout === 'logo' ? 0.3 : portrait ? 0.14 : banner ? 0.04 : 0.14) - (d.layout === 'logo' ? lockH / 2 : 0));
			[x, y] = [a === 'top-left' ? x0 : a === 'top-right' ? x1 - w : S.x + S.w / 2 - w / 2, a ? S.y + Math.max(inset, cl) : top];
		} else if (a?.startsWith('top')) [x, y] = [a === 'top-left' ? Math.max(x0, ruleLeft ? ri.x + cl + 2 : 0) : a === 'top' ? S.x + S.w / 2 - w / 2 : x1 - w, ruleTop ? ri.y + Math.max(cl + 2, pad * 0.6) : S.y + Math.max(cl, inset * 0.8)];
		else {
			const bx1 = corner && bottomOf(S) > corner[1] ? corner[0] - cl - W * 0.005 : x1;
			const bx0 = profile && t.mode !== 'beside' ? profile[0] + profile[2] + cl : x0;
			[x, y] = [logoLeft ? bx0 : bx1 - w, footY + (S.y + S.h - footY - lockH) / 2];
		}
		logo = { x: x + (le.dx ?? 0) * W, y: y + (le.dy ?? 0) * H, w, h: lockH };
	}
	const keepLogo = logo ? grow(logo, logoClear(lockH)) : null;

	// The words.
	const center = CENTERED.includes(d.layout);
	const he = E(d.lead);
	const stackAlign: 'left' | 'center' = center && !(he.anchor && he.anchor !== 'top') ? 'center' : !center && he.anchor === 'top' ? 'center' : 'left';
	const flip = (d.layout === 'cube' || d.layout === 'banner') && wide && (d.layout === 'banner' ? he.anchor?.includes('left') || E('art').anchor === 'right' : he.anchor?.includes('right') || E('art').anchor === 'left');
	const blocks = d.blocks.filter((b) => b.text.trim() && !E(b.id).hidden);
	const sizes: Record<string, number> = {};
	const tooSmall = () => blocks.every((b) => b.pref * t.s <= b.min + 0.01);
	// Past the point where every block is at its smallest there is nothing left to try.
	if (t.s < 0.96 && tooSmall() && blocks.every((b) => b.pref * (t.s + 0.04) <= b.min + 0.01)) return null;

	const build = (x: number, y: number, w: number, list = blocks, align = stackAlign): Stack | null => {
		const items: Placed[] = [];
		let cy = y;
		for (const [i, b] of list.entries()) {
			const e = E(b.id);
			const size = base && e.scale !== undefined && e.scale !== 1 && base.sizes[b.id] ? base.sizes[b.id]! * e.scale : Math.max(b.min, b.pref * t.s);
			if (size < b.min - 0.5 && base) throw new TooLong(`${b.id}.scale ${e.scale} cannot fit: it would be ${Math.round(size)}px, under its smallest readable size here (${Math.round(b.min)}px). The smallest scale is ${Math.ceil((b.min / base.sizes[b.id]!) * 100) / 100}.`);
			sizes[b.id] = size;
			if (i) cy += b.gap * (b.gap > small ? Math.max(0.6, t.s) : 1);
			const style: TextStyle =
				b.face === 'display' || b.face === 'bullet'
					? { family: fonts.display, weight: 300, size, tracking: 0, leading: b.leading ?? 1.16, color: C.ink, accent: C.node, balance: b.face === 'display', align: e.align ?? b.align ?? align }
					: { family: fonts.mono, weight: 400, size, tracking: 0.08, leading: b.face === 'tag' ? 1.2 : 1.5, color: b.muted ? C.muted : C.ink, caps: true, balance: b.face === 'mono' && align === 'center', justify: b.face === 'mono' && align === 'left' && !e.align, align: e.align ?? b.align ?? align };
			assertCovered(plain(b.text), style, b.id);
			const indent = b.face === 'bullet' ? size * 1.3 : 0;
			const place = LEADS.includes(b.id) ? d.place : {};
			const col = place.textWidth ? place.textWidth * W : b.measure ? Math.min(w, b.measure * size) : w - indent;
			const tagH = size * 1.9;
			const tagPad = tagH * 0.5 + size * 0.35;
			const l = lay(m, b.text, b.face === 'tag' ? { ...style, balance: false, justify: false } : style, b.face === 'tag' ? w - tagPad * 2 : col);
			if (l.overflow || (b.face === 'tag' && l.lines.length > 1)) return null;
			// Grown past its own size, the lead keeps to a few lines.
			if (b.id === d.lead && t.s > 1 && !e.scale && l.lines.length > (banner ? 3 : 4)) return null;
			const a = style.align ?? 'left';
			const cw = b.face === 'tag' ? l.width + tagPad * 2 : e.align && !b.measure ? col : Math.min(col, Math.max(l.width, l.justified ? l.measure : 0));
			let bx = x + indent + (align === 'center' ? (w - indent - cw) / 2 : 0) + (e.dx ?? 0) * W;
			if (place.textX !== undefined) bx = align === 'center' ? place.textX * W - cw / 2 : place.textX * W;
			if (place.textY !== undefined) cy = place.textY * H;
			cy += (e.dy ?? 0) * H;
			if (b.face === 'tag') {
				const tag = { x: bx, y: cy, w: cw, h: tagH };
				items.push({ b, l, x: bx + tagPad, y: cy + (tagH - l.height) / 2, w: l.width, box: tag, tag });
				cy += tagH;
				continue;
			}
			const lines = lineBoxes(l, bx, cy, cw);
			const box = lines.length ? { ...union(lines), y: cy, h: l.height } : { x: bx, y: cy, w: 0, h: 0 };
			const node = b.face === 'bullet' ? { x: bx - indent + size * 0.36, y: cy + (size * (b.leading ?? 1.16)) / 2, r: size * 0.3 } : undefined;
			items.push({ b, l, x: bx, y: cy, w: cw, box: node ? union([box, { x: node.x - node.r, y: node.y - node.r, w: node.r * 2, h: node.r * 2 }]) : box, node });
			cy += l.height;
		}
		return { items, x, y, w, h: items.length ? cy - y : 0 };
	};
	const moveStack = (s: Stack, dy: number): Stack => ({ ...s, y: s.y + dy, items: s.items.map((i) => ({ ...i, y: i.y + dy, box: { ...i.box, y: i.box.y + dy }, tag: i.tag && { ...i.tag, y: i.tag.y + dy }, node: i.node && { ...i.node, y: i.node.y + dy } })) });
	/** Where a column of words may go: clear of the logo when it sits among them. */
	const room = (x: number, y: number, w: number): { x: number; y: number; w: number } => {
		if (!keepLogo || !logo || logo.y > S.y + S.h * 0.5 || (rulesAt && logo.y >= footY)) return { x, y, w };
		if (keepLogo.y > y + S.h * 0.45) return { x, y, w };
		const over = keepLogo.x < x + w && rightOf(keepLogo) > x;
		if (!over) return { x, y, w };
		const left = keepLogo.x - x;
		if (stackAlign === 'left' && left > w * 0.6) return { x, y, w: left };
		return { x, y: Math.max(y, bottomOf(keepLogo) + gap * 0.6), w };
	};

	const layers: DrawnLayer[] = [];
	const paints: ((ctx: Ctx, o: PaintOpts) => void)[] = [];
	let stack: Stack | null = null;
	let art: (() => void) | undefined;
	const words = () => (stack ? stack.items.map((i) => i.box).filter((r) => r.w > 0) : []);
	const others = () => [...footTexts.map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.l.height })), ...(keepLogo ? [keepLogo] : [])];
	const ae = E('art');
	const artOn = !ae.hidden;
	const pic = pics.picture ?? null;
	const regionTop = ruleTop ? ri.y : 0;
	const regionLeft = ruleLeft ? ri.x : 0;

	/** A picture in the drawing's place, filling `r`, inside corner ticks. */
	const picture = (r: Rect): boolean => {
		const e = E('picture');
		const k = e.scale ?? 1;
		const b: Rect = { x: r.x + (r.w * (1 - k)) / 2 + (e.dx ?? 0) * W, y: r.y + (r.h * (1 - k)) / 2 + (e.dy ?? 0) * H, w: r.w * k, h: r.h * k };
		if (b.w < min * 0.16 || b.h < min * 0.16) return false;
		art = () => {
			const p = pic!;
			paints.push((ctx) => {
				const f = fillOf(p, b.w, b.h);
				ctx.save();
				ctx.beginPath();
				ctx.rect(b.x, b.y, b.w, b.h);
				ctx.clip();
				ctx.drawImage(p.canvas, b.x + (b.w - p.width * f) / 2, b.y + (b.h - p.height * f) / 2, p.width * f, p.height * f);
				if (d.shade > 0) {
					ctx.fillStyle = tokenAlpha('bg-dark', Math.min(0.92, d.shade / 100), 'dark');
					ctx.fillRect(b.x, b.y, b.w, b.h);
				}
				ctx.restore();
				drawCorners(ctx, b, 16 * u, Math.max(1, u), C.ink);
			});
			layers.push({ id: 'picture', kind: 'picture', box: b, can: { move: true, scale: [0.5, 1.2] } });
		};
		return true;
	};

	/** A dome rising to `bottom`, its top no higher than `prefTop` and clear of every word, fading before the foot. */
	const dome = (o: { cx: number; r: number; prefTop: number; bottom: number; minShow: number; tilt: number; ring: boolean; pole: boolean; nodes: number; left: number; right: number; top?: number; whole?: boolean }): boolean => {
		const r = o.r * (ae.scale ?? 1);
		const R = r * 1.035;
		const cx = o.cx + (ae.dx ?? 0) * W;
		const clear = Math.max(small * 0.7, 10 * u);
		let cy = o.prefTop + R;
		for (const b of [...words(), ...others()]) {
			if (b.y >= o.bottom) continue;
			const g = grow(b, clear);
			const dx = cx < g.x ? g.x - cx : cx > rightOf(g) ? cx - rightOf(g) : 0;
			if (dx < R) cy = Math.max(cy, Math.min(bottomOf(g), o.bottom) + Math.sqrt(R * R - dx * dx));
		}
		cy += (ae.dy ?? 0) * H;
		const top = cy - R;
		const show = o.bottom - top;
		if (show < o.minShow) return false;
		const rTop = o.top ?? regionTop;
		const region: Rect = { x: o.left, y: rTop, w: o.right - o.left, h: o.bottom - rTop };
		const fadeH = Math.min(show * 0.34, S.h * 0.14);
		const halfAt = (y: number) => Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
		const offL = cx - halfAt(o.bottom) < o.left - 0.5;
		const offR = cx + halfAt(o.bottom) > o.right + 0.5;
		const fadeW = Math.min(S.w * 0.07, (o.right - o.left) * 0.12);
		const bounds: Rect = { x: o.left + (offL ? fadeW * 0.6 : 0), y: Math.max(rTop, 0), w: 0, h: 0 };
		bounds.w = o.right - (offR ? fadeW * 0.6 : 0) - bounds.x;
		bounds.h = o.bottom - fadeH * 0.45 - bounds.y;
		const avoid = [...words(), ...others()];
		const nodeSize = (portrait ? S.w * 0.02 : Math.max(S.h * 0.028, W * 0.0085)) / u;
		const fades = (ctx: Ctx) => {
			drawFade(ctx, { x: region.x, y: o.bottom - fadeH, w: region.w, h: fadeH }, 'bottom', C.bg);
			if (offL) drawFade(ctx, { x: region.x, y: top - 4 * u, w: fadeW, h: o.bottom - top + 4 * u }, 'left', C.bg);
			if (offR) drawFade(ctx, { x: rightOf(region) - fadeW, y: top - 4 * u, w: fadeW, h: o.bottom - top + 4 * u }, 'right', C.bg);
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
			const ink: Rect[] = [];
			for (let i = 0; i < n; i++) {
				const y = top + (show * i) / n;
				const half = halfAt(y + show / n / 2);
				const l = Math.max(region.x, cx - half);
				const rr = Math.min(rightOf(region), cx + half);
				if (rr > l) ink.push({ x: l, y, w: rr - l, h: show / n });
			}
			layers.push({ id: 'art', kind: 'art', box: { x: cx - R, y: top, w: R * 2, h: R * 2 }, ink, bleeds: true, fades: true, can: artCan(d.layout) });
		};
		return true;
	};
	/** A whole globe or cube inside `r`. */
	const whole = (kind: 'globe' | 'cube', r: Rect, fill: number, bleed = 0): boolean => {
		const k = ae.scale ?? 1;
		const cx = r.x + r.w / 2 + (ae.dx ?? 0) * W;
		const cy = r.y + r.h / 2 + (ae.dy ?? 0) * H;
		const avoid = [...words(), ...others()];
		const nodeSize = (portrait ? S.w * 0.02 : Math.max(S.h * 0.028, W * 0.0085)) / u;
		const all: Rect = { x: 0, y: 0, w: W, h: H };
		if (kind === 'globe') {
			const R = (Math.min(r.w, r.h) / 2) * fill * k;
			if (R * 2 < min * 0.22) return false;
			const rad = R / 1.035;
			art = () => {
				paints.push((ctx, po) => drawGlobe(ctx, { cx, cy, r: rad, tilt: 22, seed: d.seed, nodes: 3, nodeSize: Math.min(nodeSize, (R * 0.11) / u), ring: false, pole: false }, u, all, C.grid, C.node, C.bg, avoid, po.motion ?? {}));
				layers.push({ id: 'art', kind: 'art', box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 }, ink: slices(cx, cy, R, (y) => Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)))), can: artCan(d.layout) });
			};
			return true;
		}
		// The cube with its dotted ghost is 2.22 of its edge wide and 2.56 tall, its middle an edge above its near corner.
		const size = Math.min(r.w / 2.22, (r.h * (1 + bleed)) / 2.56) * fill * k;
		const hw = size * 1.11;
		const hh = size * 1.28;
		if (hh * 2 < min * 0.26) return false;
		if (bleed) {
			// Running off the foot rule as the tool runs it: its top at the box's, its foot fading out above the rule.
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
					drawCube(ctx, { x: cx, y: ccy + size, size, seed: d.seed, nodes: 5, nodeSize: Math.min(nodeSize, (size * 0.085) / u) }, u, { x: 0, y: 0, w: W, h: end - fadeH }, C.grid, C.node, C.bg, avoid, po.motion ?? {});
					if (ccy + hh > footY - fadeH) drawFade(ctx, { x: cx - hw - 2, y: end - fadeH, w: hw * 2 + 4, h: fadeH }, 'bottom', C.bg);
					ctx.restore();
				});
				const shown = end - fadeH * 0.6;
				layers.push({ id: 'art', kind: 'art', box: { x: cx - hw, y: top, w: hw * 2, h: hh * 2 }, ink: slices(cx, ccy, hh, (y) => Math.min(hw, (hh - Math.abs(y - ccy)) * Math.sqrt(3))).filter((q) => q.y < shown).map((q) => ({ ...q, h: Math.min(q.h, shown - q.y) })), fades: true, can: artCan(d.layout) });
			};
			return true;
		}
		art = () => {
			paints.push((ctx, po) => drawCube(ctx, { x: cx, y: cy + size, size, seed: d.seed, nodes: 5, nodeSize: Math.min(nodeSize, (size * 0.085) / u) }, u, all, C.grid, C.node, C.bg, avoid, po.motion ?? {}));
			layers.push({ id: 'art', kind: 'art', box: { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 }, ink: slices(cx, cy, hh, (y) => Math.min(hw, (hh - Math.abs(y - cy)) * Math.sqrt(3))), can: artCan(d.layout) });
		};
		return true;
	};

	const fitsStack = (s: Stack, limit: number, xMax = x1) => s.items.every((i) => i.box.w === 0 || (i.box.y + i.box.h <= limit + 0.5 && i.box.x >= S.x - 0.5 && rightOf(i.box) <= xMax + 0.5 && i.box.y >= S.y - 0.5 && !safe.avoid.some((a) => lineBoxes(i.l, i.x, i.y, i.w).some((r) => meet(r, a)))));
	const moved = t.loose;
	const ok = (s: Stack | null, limit: number, xMax = x1): s is Stack => !!s && (moved || fitsStack(s, limit, xMax));
	const profileLimit = (s: Stack, limit: number) => (profile && t.mode === 'above' && s.items.some((i) => i.box.x < profile[0] + profile[2]) ? Math.min(limit, profile[1] - gap * 0.4) : limit);

	const cw = x1 - x0;
	// Words a person made bigger take room from the drawing before they are refused.
	const relax = Object.entries(d.edits).some(([id, e]) => (e.scale ?? 1) > 1 && id !== 'art' && id !== 'logo' && id !== 'loader') ? 0.6 : 1;
	const narrower = [1, 0.85, 0.7][t.wide]!;
	switch (d.layout) {
		case 'globe': {
			if (banner) {
				// The dome takes the height from the top of the stage to the foot rule, and the words the width it leaves.
				// Art may run into a strip the platform crops (words and the logo may not).
				const top = keepLogo && logo!.y < S.y + S.h / 2 && rightOf(keepLogo) > x0 + cw * 0.4 ? bottomOf(keepLogo) : gap * 0.4;
				const h = footY - top;
				const R = h * 1.18 * (ae.scale ?? 1);
				const chord = 2 * Math.sqrt(2 * R * h - h * h);
				const artW = Math.min(chord * 0.9, cw * [0.6, 0.52, 0.44][t.wide]!);
				const colW = blocks.length && (artOn || pic) ? cw - artW - gap * 1.5 : cw;
				const rm = room(x0, y0, colW);
				stack = build(rm.x, rm.y, rm.w);
				if (!ok(stack, profileLimit(stack ?? { items: [], x: 0, y: 0, w: 0, h: 0 }, footY - gap * 0.6))) return null;
				const rx0 = blocks.length ? x0 + colW + gap * 1.5 : x0;
				if (pic) {
					if (!picture({ x: rx0, y: y0, w: x1 - rx0, h: footY - gap * 0.6 - y0 })) return null;
				} else if (artOn) {
					const cx = blocks.length ? x1 - artW / 2 + (chord - artW) * 0.2 : S.x + S.w / 2;
					if (!dome({ cx, r: R / 1.035 / (ae.scale ?? 1), prefTop: top, bottom: footY, minShow: h * 0.75 * relax, tilt: 16, ring: false, pole: false, nodes: 5, left: blocks.length ? rx0 - gap * 0.5 : regionLeft, right: W, top: 0 })) return null;
				}
				break;
			}
			const colW = cw * (portrait ? [0.86, 0.94, 1][t.wide]! : [0.58, 0.74, 0.96][t.wide]!);
			const rm = room(x0, y0, colW);
			const heads = blocks.filter((b) => b.id !== 'body' && b.id !== 'note2');
			const notes = blocks.filter((b) => b.id === 'body' || b.id === 'note2');
			stack = build(rm.x, rm.y, he.anchor === 'top' || he.anchor === 'top-right' ? cw : rm.w, heads);
			if (!stack) return null;
			if (he.anchor === 'top-right') stack = shiftRight(stack, x1);
			if (notes.length) {
				const ny = (heads.length ? rm.y + stack.h + notes[0]!.gap : rm.y);
				const nw = notes.length > 1 ? (cw - gap * 2.5) / 2 : cw * (portrait ? 0.86 : 0.6);
				for (const [i, n] of notes.entries()) {
					const s = build(x0, ny, Math.min(nw, (n.measure ?? 99) * Math.max(n.min, n.pref * t.s) * (n.measure ? 1 : 1)), [n], he.anchor === 'top' && notes.length === 1 ? 'center' : 'left');
					if (!s) return null;
					// The second note ends at the right edge, as the tool sets it.
					const item = s.items[0]!;
					const shift = i && notes.length > 1 ? x1 + (E(n.id).dx ?? 0) * W - (item.x + Math.max(item.w, item.l.width)) : he.anchor === 'top-right' ? x1 - rightOf(item.box) : he.anchor === 'top' ? (x0 + x1) / 2 - (item.box.x + item.box.w / 2) : 0;
					stack.items.push({ ...item, x: item.x + shift, box: { ...item.box, x: item.box.x + shift } });
				}
			}
			if (!ok(stack, footY - gap)) return null;
			if (pic) {
				const top = words().length ? Math.max(...words().map(bottomOf)) + gap : y0;
				if (!picture({ x: x0, y: top, w: cw, h: footY - gap * 0.8 - top }) || footY - top < S.h * 0.3) return null;
			} else if (artOn && !dome({ cx: S.x + S.w * 0.54, r: (portrait ? 1.06 : 0.62) * S.w, prefTop: S.y + S.h * (portrait ? 0.4 : 0.44), bottom: footY, minShow: S.h * (t.wide < 2 ? 0.24 : 0.2), tilt: 16, ring: false, pole: false, nodes: 6, left: regionLeft, right: W })) return null;
			break;
		}
		case 'horizon':
		case 'partner':
		case 'logo': {
			if (d.layout !== 'logo' && blocks.length) {
				const beside = profile ? W - 2 * (profile[0] + profile[2] + W * 0.012) : cw;
				const full = cw * (portrait ? [0.9, 0.96, 1][t.wide]! : banner ? [0.5, 0.62, 0.8][t.wide]! : [0.58, 0.72, 0.92][t.wide]!);
				const under = logo && logo.y < S.y + S.h * 0.5 ? bottomOf(keepLogo!) + gap * (banner ? 0.3 : 0.8) : 0;
				const top = d.layout === 'partner' ? under || S.y + S.h * 0.12 : Math.max(under, S.y + S.h * (portrait ? 0.11 : banner ? 0.04 : 0.12));
				const cx = S.x + S.w / 2;
				stack = build(cx - full / 2, top, full);
				// Words low enough to meet the profile picture keep to the middle.
				if (profile && stack?.items.some((i) => meet(grow(i.box, gap * 0.3), { x: profile[0], y: profile[1], w: profile[2], h: profile[3] }))) stack = build(cx - Math.min(full, beside) / 2, top, Math.min(full, beside));
				if (!stack) return null;
				if (he.anchor === 'top-left') stack = shiftLeft(stack, x0);
				if (he.anchor === 'top-right') stack = shiftRight(stack, x1);
				if (!ok(stack, footTop - gap)) return null;
			}
			if (mark) break;
			if (pic) {
				const top = Math.max(S.y + inset, ...words().map(bottomOf), logo ? bottomOf(keepLogo!) : 0) + gap;
				const px0 = profile ? profile[0] + profile[2] + gap : x0;
				const px1 = profile ? W - px0 : x1;
				if (footTop - top < S.h * (banner ? 0.2 : 0.26) || !picture({ x: px0, y: top, w: px1 - px0, h: footTop - top })) return null;
			} else if (artOn) {
				const pref = d.layout === 'logo' ? (portrait ? 0.5 : 0.56) : d.layout === 'partner' ? (portrait ? 0.5 : 0.56) : portrait ? 0.4 : 0.46;
				if (!dome({ cx: S.x + S.w / 2, r: (portrait ? 0.92 : banner ? 0.62 : 0.75) * S.w, prefTop: S.y + S.h * pref, bottom: footTop, minShow: S.h * (banner ? (d.layout === 'horizon' ? 0.3 : 0.2) * relax : 0.16), tilt: portrait ? 34 : 26, ring: true, pole: true, nodes: d.layout === 'partner' ? 5 : 6, left: 0, right: W })) return null;
			}
			break;
		}
		case 'cube': {
			if (portrait) {
				const rm = room(x0, y0, cw * [0.86, 0.94, 1][t.wide]!);
				stack = build(rm.x, rm.y, rm.w);
				if (!ok(stack, footY - gap)) return null;
				const top = words().length ? Math.max(...words().map(bottomOf)) + gap : y0;
				const r: Rect = { x: x0, y: top, w: cw, h: footY - gap - top };
				if (pic ? !picture(r) : artOn && (r.h < S.h * 0.26 || !whole('cube', r, 0.86))) return null;
				break;
			}
			// On a banner the cube is sized by the height (its foot running off the rule), elsewhere by a share of the width.
			const cubeTop = banner ? gap * 0.5 : 0;
			const artW = banner && !pic ? Math.min(cw * 0.46, ((footY - cubeTop) * 1.4 * 2.22) / 2.56) * narrower * Math.max(1, ae.scale ?? 1) : cw * [0.4, 0.34, 0.28][t.wide]! * (pic ? 1.1 : Math.max(1, ae.scale ?? 1));
			const colW = blocks.length && (artOn || pic) ? cw - artW - gap * (banner ? 1.5 : 1) : cw;
			const ax = flip || !blocks.length ? x0 : x0 + colW + gap * (banner ? 1.5 : 1);
			const tx = flip ? x0 + artW + gap : x0;
			const rm = room(tx, y0, colW);
			stack = build(rm.x, rm.y, rm.w);
			if (!stack) return null;
			const bottom = footY - gap * 0.8;
			if (he.anchor === 'left' || he.anchor === 'right') stack = moveStack(stack, Math.max(0, (bottom - rm.y - stack.h) / 2));
			if (he.anchor?.startsWith('bottom')) stack = moveStack(stack, Math.max(0, bottom - rm.y - stack.h));
			if (!ok(stack, profileLimit(stack, bottom))) return null;
			const r: Rect = { x: ax, y: ri.y + gap * 0.5, w: blocks.length ? artW : cw, h: footY - ri.y - gap };
			if (keepLogo && logo!.y < S.y + S.h / 2 && meet(keepLogo, r)) {
				const b = bottomOf(r);
				r.y = bottomOf(keepLogo);
				r.h = b - r.y;
			}
			if (banner && !pic) {
				const rb: Rect = { x: ax, y: keepLogo && logo!.y < S.y + S.h / 2 && meet(keepLogo, { ...r, y: cubeTop, h: footY - cubeTop }) ? bottomOf(keepLogo) : cubeTop, w: blocks.length ? artW : cw, h: 0 };
				rb.h = footY - rb.y;
				if (artOn && !whole('cube', rb, 1, 0.4)) return null;
				break;
			}
			if (pic ? !picture(r) : artOn && !whole('cube', r, 0.86)) return null;
			break;
		}
		case 'banner': {
			const top = Math.max(S.y + Math.max(inset * 0.6, gap * 0.6), keepLogo && portrait && logo!.y < S.y + S.h / 2 ? bottomOf(keepLogo) : 0);
			if (portrait) {
				stack = build(x0, 0, cw);
				if (!stack) return null;
				const sh = stack.h;
				const bottom = footY - gap;
				stack = moveStack(stack, bottom - sh);
				if (!ok(stack, bottom + 0.5) || bottom - sh < S.y) return null;
				const ty = blocks.length ? Math.min(...words().map((w) => w.y)) - gap * 1.4 : bottom;
				const r: Rect = { x: x0, y: top, w: cw, h: ty - top };
				if (r.h < S.h * 0.28 || (pic ? !picture(r) : artOn && !whole('globe', r, 0.86))) return null;
				break;
			}
			// On a banner the globe is most of the height; elsewhere a share of the width.
			const artW = banner && !pic ? Math.min(cw * 0.4, H * 0.86) * narrower * Math.max(1, ae.scale ?? 1) : cw * [0.36, 0.3, 0.24][t.wide]! * (pic ? 1.1 : Math.max(1, ae.scale ?? 1));
			const colW = blocks.length && (artOn || pic) ? cw - artW - gap * 1.5 : cw;
			const tx = flip ? x0 : x1 - colW;
			const ax = flip ? x1 - artW : x0;
			stack = build(tx, 0, colW);
			if (!stack) return null;
			const bottom = footY - gap * 0.6;
			const free = bottom - top - stack.h;
			if (free < -0.5 && !moved) return null;
			// A lockup over the words' column pushes them down.
			const under = keepLogo && logo!.y < S.y + S.h / 2 && rightOf(keepLogo) > tx && keepLogo.x < tx + colW ? bottomOf(keepLogo) + gap * 0.3 : top;
			const free2 = bottom - under - stack.h;
			if (free2 < -0.5 && !moved) return null;
			stack = moveStack(stack, under + Math.max(0, he.anchor?.startsWith('top') ? 0 : he.anchor?.startsWith('bottom') ? free2 : free2 / 2));
			if (!ok(stack, bottom)) return null;
			const tall = banner && !pic ? Math.min(H * 0.86, artW) : 0;
			const r: Rect = tall ? { x: blocks.length ? ax : x0, y: (H - tall) / 2, w: blocks.length ? artW : cw, h: tall } : { x: blocks.length ? ax : x0, y: S.y + gap * 0.4, w: blocks.length ? artW : cw, h: footY - S.y - gap * 0.8 };
			if (keepLogo && meet(keepLogo, r)) {
				// The lockup keeps its clear space: the drawing takes the room above or under it.
				const b = bottomOf(r);
				if (logo!.y < S.y + S.h / 2) r.y = bottomOf(keepLogo);
				else r.h = keepLogo.y - r.y;
				if (logo!.y < S.y + S.h / 2) r.h = b - r.y;
			}
			if (pic ? !picture(r) : artOn && !whole('globe', r, tall ? 1 : 0.87)) return null;
			break;
		}
		case 'plain': {
			const rm = room(x0, y0, cw * [0.78, 0.9, 1][t.wide]!);
			stack = build(rm.x, rm.y, he.anchor === 'top' ? cw : rm.w);
			if (stack && he.anchor === 'top-right') stack = shiftRight(stack, x1);
			if (!ok(stack, footY - gap)) return null;
			break;
		}
		case 'loader': {
			const be = E('loader');
			const fs = Math.max(small, Math.min(cw * 0.03, S.h * 0.075)) * (be.scale ?? 1);
			const label = d.copy['loader-label']?.trim() ?? '';
			const named = !!label || d.progress !== undefined;
			const barH = named ? fs * 4.1 : fs * 2;
			const barTop = (portrait ? Math.max(S.y + S.h * 0.56, 0) : footY - gap - barH) + (be.dy ?? 0) * H;
			const bx = x0 + (be.dx ?? 0) * W;
			const rm = room(x0, y0, cw * (portrait ? [0.86, 0.94, 1][t.wide]! : [0.6, 0.78, 1][t.wide]!));
			stack = build(rm.x, rm.y, he.anchor === 'top' ? cw : rm.w);
			if (stack && he.anchor === 'top-right') stack = shiftRight(stack, x1);
			const limit = portrait ? footY - gap * 2 - barH : barTop - gap;
			if (!ok(stack, limit) || barTop < S.y) return null;
			const bt = portrait ? Math.min(footY - gap - barH, Math.max(barTop, stack.y + stack.h + gap)) : barTop;
			const by = bt + barH - fs * 0.95;
			const progress = d.progress ?? 58;
			art = () => {
				paints.push((ctx, po) => drawBar(ctx, bx, by, cw, po.motion?.progress ?? progress, fs, C.ink, C.node, C.bg, po.motion ?? {}));
				layers.push({ id: 'loader', kind: 'art', box: { x: bx, y: by - fs * 0.95, w: cw, h: fs * 1.9 }, can: artCan('loader') });
			};
			if (named) {
				const style: TextStyle = { family: fonts.mono, weight: 400, size: fs, tracking: 0.4, leading: 1.2, caps: true, color: C.ink };
				let room2 = cw;
				if (d.progress !== undefined) {
					const pl = lay(m, `${Math.round(progress)}%`, { ...style, tracking: 0.04, align: 'right' }, cw);
					room2 -= pl.width + gap;
					footTexts.push({ id: 'progress', l: pl, x: bx + cw - pl.width, y: bt, w: pl.width, text: `${Math.round(progress)}%` });
				}
				if (label && !E('loader-label').hidden) {
					assertCovered(plain(label), style, 'loader-label');
					let l: ReturnType<typeof lay> | undefined;
					for (const tracking of [0.4, 0.2, 0.08]) {
						l = lay(m, label, { ...style, tracking }, room2);
						if (!l.overflow && l.lines.length === 1) break;
					}
					if (l!.overflow || l!.lines.length > 1) return null;
					footTexts.push({ id: 'loader-label', l: l!, x: bx + (E('loader-label').dx ?? 0) * W, y: bt + (E('loader-label').dy ?? 0) * H, w: l!.width, text: label });
				}
			}
			break;
		}
	}

	// Layers, in the order they are painted.
	art?.();
	if (rulesAt && !E('rules').hidden && d.rules) {
		const top = ruleTop ? ri.y : undefined;
		const left = ruleLeft ? ri.x : undefined;
		paints.push((ctx, po) => drawRules(ctx, u, W, H, { top, left, bottom: footY }, C.grid, po.motion?.march ?? 0));
		const lw = Math.max(0.6, 1.1 * u);
		const ink: Rect[] = [{ x: left ?? 0, y: footY - lw / 2, w: W - (left ?? 0), h: lw }];
		if (top !== undefined) ink.push({ x: 0, y: top - lw / 2, w: W, h: lw });
		if (left !== undefined) ink.push({ x: left - lw / 2, y: 0, w: lw, h: H });
		// The lines run off the picture by design; the box is the frame they close.
		layers.push({ id: 'rules', kind: 'art', box: { x: left ?? 0, y: top ?? 0, w: W - (left ?? 0), h: footY - (top ?? 0) }, ink, bleeds: true, can: { hide: true } });
	}
	const push = (id: string, l: Laid, x: number, y: number, w: number, raw: string, box: Rect, slot: string, extra: { own?: boolean } = {}) => {
		layers.push({ id, kind: 'text', box, ink: lineBoxes(l, x, y, w), text: { asked: raw.replace(/\s+/g, ' ').trim(), drawn: drawnText(l, raw), size: l.size, color: l.style.color!, ground: [C.bg], ...(d.samples?.includes(slot) ? { sample: true } : {}), ...extra }, can: textCanFor(d.layout, id, d.lead, l.size, d.blocks.find((b) => b.id === id)?.min) });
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
			if (f.id === 'progress' && po.motion?.progress !== undefined) {
				const pl = lay(m, `${Math.round(po.motion.progress)}%`, f.l.style, f.w * 3);
				drawLaid(ctx, pl, f.x + f.w - pl.width, f.y, pl.width);
			} else drawLaid(ctx, f.l, f.x, f.y, f.w);
		});
		push(f.id, f.l, f.x, f.y, f.w, f.text, { x: f.x, y: f.y, w: f.w, h: f.l.height }, f.id, f.id === 'progress' || (f.id === 'foot-left' && d.copy['foot-left'] === undefined) ? { own: true } : {});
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
			if (mark) drawMark(ctx, lb.x, lb.y, lockH, d.lockup === 'ink' ? C.ink : C.node);
			else drawLogo(ctx, lb.x, lb.y, lockH, d.lockup === 'ink' ? C.ink : C.node, C.ink);
			ctx.restore();
			if (partner) partner.draw(ctx, lb.x, lb.y, C);
		});
		layers.push({ id: 'logo', kind: 'logo', box: lb, logo: { clear: logoClear(lockH), min: minLock }, can: logoCanFor(d.layout, lockH / (le.scale ?? 1), minLock) });
		if (partner) {
			const pb: Rect = { x: lb.x + partner.at, y: lb.y + lockH / 2 - partner.ph / 2, w: partner.pw, h: partner.ph };
			layers.push(partner.laid ? { id: 'partner-name', kind: 'text', box: pb, ink: [pb], over: ['logo'], text: { asked: d.copy['partner-name'] ?? '', drawn: drawnText(partner.laid, d.copy['partner-name'] ?? ''), size: partner.laid.size, color: C.ink, ground: [C.bg], ...(d.samples?.includes('partner-name') ? { sample: true } : {}) }, can: {} } : { id: 'partner', kind: 'picture', box: pb, over: ['logo'], can: {} });
		}
	}
	const paint = (ctx: Ctx, po: PaintOpts = {}) => {
		ctx.save();
		ctx.fillStyle = C.bg;
		ctx.fillRect(0, 0, W, H);
		// Grain goes under the words: after the drawing and its fades, so a faded foot has the ground's grain.
		const arts = (art ? 1 : 0) + (rulesAt && !E('rules').hidden && d.rules ? 1 : 0);
		paints.slice(0, arts).forEach((p) => p(ctx, po));
		if (!po.svg) drawGrain(ctx, d.grain, C.dark);
		paints.slice(arts).forEach((p) => p(ctx, po));
		ctx.restore();
	};
	return { plan: { layers, paint, frame: { w: W, h: H }, logo: logo ?? undefined }, base: { sizes } };
}

/** Text as drawn: the lines joined, in the case it was written (capitals are styling). */
function drawnText(l: Laid, raw: string): string {
	const got = linesText(l).join(' ').replace(/^“(.*)”$/, (all, inside: string) => (/^[“"]/.test(raw.trim()) ? all : inside));
	return got === plain(raw) || (l.style.caps && got === plain(raw).toUpperCase()) ? raw.replace(/\s+/g, ' ').trim() : got;
}

const textCanFor = (layout: Layout, id: string, lead: string, size: number, min?: number): Can => {
	const can = textCan(layout, id, lead);
	if (!can.scale) return can;
	return { ...can, scale: [min ? Math.min(1, Math.ceil((min / size) * 100) / 100) : can.scale[0], can.scale[1]] };
};
const logoCanFor = (layout: Layout, h: number, min: number): Can => {
	const can = logoCan(layout);
	return { ...can, scale: [Math.min(1, Math.max(can.scale![0], Math.ceil((min / h) * 100) / 100)), can.scale![1]] };
};

function slices(cx: number, cy: number, hh: number, half: (y: number) => number): Rect[] {
	const n = 24;
	const out: Rect[] = [];
	for (let i = 0; i < n; i++) {
		const y = cy - hh + (2 * hh * i) / n;
		const w = half(y + hh / n);
		if (w > 0) out.push({ x: cx - w, y, w: w * 2, h: (2 * hh) / n });
	}
	return out;
}

const slide = (s: Stack, f: (i: Placed) => number): Stack => ({
	...s,
	items: s.items.map((i) => {
		const dx = f(i);
		return { ...i, x: i.x + dx, box: { ...i.box, x: i.box.x + dx }, tag: i.tag && { ...i.tag, x: i.tag.x + dx }, node: i.node && { ...i.node, x: i.node.x + dx } };
	}),
});
const shiftRight = (s: Stack, x1: number) => {
	const r = Math.max(...s.items.map((i) => rightOf(i.box)));
	return slide(s, () => x1 - r);
};
const shiftLeft = (s: Stack, x0: number) => slide(s, (i) => x0 - i.box.x);

/** The partner's row: a cross after the lockup, then its logo or its name, in the tool's lockup units (304 tall). */
function partnerRow(m: Ctx, d: Design, pic: Picture | null, lh: number, fonts: Fonts) {
	const name = (d.copy['partner-name'] ?? '').trim();
	const lw = lh * logoRatio();
	const gap = (74 / 304) * lh;
	const times = (46 / 304) * lh;
	let pw: number;
	let ph = lh * 0.82;
	let laid: Laid | undefined;
	if (pic) {
		pw = (ph * pic.width) / Math.max(1, pic.height);
		if (pw > lw * 1.6) {
			pw = lw * 1.6;
			ph = (pw * pic.height) / Math.max(1, pic.width);
		}
	} else {
		const style: TextStyle = { family: fonts.display, weight: 400, size: lh * 0.62, leading: 1.2 };
		assertCovered(plain(name), style, 'partner-name');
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
		draw(ctx: Ctx, x: number, y: number, C: Colors) {
			const cy = y + lh / 2;
			const cx = x + lw + gap + times / 2;
			ctx.save();
			ctx.strokeStyle = C.ink;
			ctx.globalAlpha = 0.55;
			ctx.lineWidth = (6 / 304) * lh;
			ctx.lineCap = 'round';
			ctx.setLineDash([]);
			ctx.beginPath();
			ctx.moveTo(cx - times / 2, cy - times / 2);
			ctx.lineTo(cx + times / 2, cy + times / 2);
			ctx.moveTo(cx + times / 2, cy - times / 2);
			ctx.lineTo(cx - times / 2, cy + times / 2);
			ctx.stroke();
			ctx.restore();
			if (pic) ctx.drawImage(pic.canvas, x + at, cy - ph / 2, pw, ph);
			else if (laid) drawLaid(ctx, { ...laid, style: { ...laid.style, color: C.ink } }, x + at, cy - ph / 2 + lh * 0.03, pw);
		},
	};
}
