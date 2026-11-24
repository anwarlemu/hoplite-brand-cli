import { compose, layersOf, safeOf, smallest, type Block, type Pictures, type PaintOpts } from './compose.js';
import { surface, toLossy, toPng, toRgb, toSvg } from './canvas.js';
import { pick, unknown } from './io.js';
import { lockupNames } from './logo.js';
import { clampDim, frameOf, imageDoc, TEMPLATES, themeNames, unitOf, type Design, type DrawnLayer, type LayerEdit, type Placing, type Template } from './og.js';
import { imagesToPdf } from './pdf.js';
import { readPicture, type Picture } from './picture.js';

// Share images and social posts as an API: a request (template, size, copy, changes to layers) becomes a design, and a
// design becomes PNG, JPEG, WebP, SVG and PDF. The `image` and `design` commands are thin layers over this.

/** Every size id with its pixels and the names it also answers to. */
export function imageSizes(): { id: string; group: string; label: string; width: number; height: number; aliases: string[]; safe: { x: number; y: number; w: number; h: number }; avoid: { x: number; y: number; w: number; h: number }[]; maxBytes: number; only?: string[]; note?: string }[] {
	return Object.entries(imageDoc().sizes).map(([id, s]) => {
		const safe = safeOf({ size: id, w: s.w, h: s.h });
		return { id, group: s.group, label: s.label, width: s.w, height: s.h, aliases: s.aliases ?? [], safe: safe.area, avoid: safe.avoid, maxBytes: s.maxBytes, ...(s.only ? { only: s.only } : {}), ...(s.note ? { note: s.note } : {}) };
	});
}

/** A size as typed: an id (`og`, `story`), an alias (`x`, `16:9`), or `custom`. */
export function sizeId(typed: string): string {
	const t = typed.trim().toLowerCase();
	if (t === 'custom') return 'custom';
	const hit = imageSizes().find((s) => s.id === t || s.aliases.includes(t));
	if (!hit) throw unknown('size', typed, [...imageSizes().map((s) => s.id), 'custom']);
	return hit.id;
}

/** The sizes a template can be drawn at. */
export const sizesOf = (t: Template) => imageSizes().filter((s) => !s.only || s.only.includes(t)).map((s) => s.id);

/** Every name a piece of copy answers to: its own, and the names other brands' commands and older flags use. */
export const COPY_ALIASES: Record<string, string> = { note: 'body', title: 'headline', subtitle: 'body', footLeft: 'foot-left', footRight: 'foot-right', partnerName: 'partner-name', loaderLabel: 'loader-label', page: 'number' };
export const COPY = ['headline', 'body', 'note2', 'badge', 'number', 'foot-left', 'foot-right', 'partner-name', 'loader-label'];
export const copyKey = (k: string) => COPY_ALIASES[k] ?? k;

/** The settings of an image, by any of their names. Copy that is not passed is not drawn. */
export type Settings = { theme?: string; lockup?: string; seed?: number; shade?: number; progress?: number; grain?: number; textX?: number; textY?: number; textSize?: number; textWidth?: number; edits?: Record<string, LayerEdit>; sample?: boolean } & { [copy: string]: unknown };
export type ImageRequest = { template: string; size?: string; width?: number; height?: number; set?: Settings; partner?: boolean };

const SETTINGS = ['theme', 'lockup', 'seed', 'shade', 'progress', 'grain', 'textX', 'textY', 'textSize', 'textWidth', 'edits', 'sample'];

/** The design a request draws. Copy a template has no place for, and copy it cannot do without, are errors. */
export function designOf(req: ImageRequest): Design {
	const template = pick('template', req.template, TEMPLATES);
	const size = req.size ? sizeId(req.size) : 'og';
	if (size === 'custom' && (!req.width || !req.height)) throw new Error('A custom size needs --width and --height (160 to 4000).');
	if (size !== 'custom' && (req.width || req.height)) throw new Error(`--width and --height go with --size custom, not ${size}.`);
	const s = imageDoc().sizes[size];
	if (s?.only && !s.only.includes(template)) throw new Error(s.only.length ? `${s.label} (${size}) holds the ${s.only.join(' or ')} template only, not ${template}.` : `${s.label} (${size}) is for your own layout: ${'design new compose --size'} ${size}, then add blocks.`);
	const w = s?.w ?? clampDim(req.width!);
	const h = s?.h ?? clampDim(req.height!);
	const t = imageDoc().templates[template];
	const set = req.set ?? {};
	const copy: Record<string, string> = {};
	const samples: string[] = [];
	for (const [k, v] of Object.entries(set)) {
		if (SETTINGS.includes(k) || v === undefined) continue;
		const key = copyKey(k);
		if (!COPY.includes(key)) throw unknown('setting', k, [...COPY, ...SETTINGS]);
		if (typeof v !== 'string') throw new Error(`"${k}" takes text.`);
		if (!t.slots.includes(key)) {
			if (v.trim()) throw new Error(`The ${template} template has no place for --${key}. It takes ${t.slots.map((x) => `--${x}`).join(', ')}.${templatesWith(key).length ? ` --${key} goes with ${templatesWith(key).join(', ')}.` : ''}`);
			continue;
		}
		copy[key] = v;
	}
	let progress = set.progress;
	if (progress !== undefined && template !== 'loader') throw new Error(`--progress goes with loader, not ${template}.`);
	if (set.sample) {
		for (const [k, v] of Object.entries(t.sample)) {
			if (k === 'progress') progress ??= Number(v);
			else if (copy[k] === undefined) {
				copy[k] = v;
				samples.push(k);
			}
		}
	}
	if (size === 'avatar') for (const k of Object.keys(copy)) if (copy[k]?.trim() && !samples.includes(k)) throw new Error(`A profile picture holds the mark alone: there is no room for --${k}.`);
	for (const r of t.required) if (!copy[r]?.trim() && !(r === 'partner-name' && req.partner)) throw new Error(`The ${template} template needs --${r}${r === 'partner-name' ? ' (or --partner, a logo file)' : ''}. --sample fills in sample copy.`);
	const place: Placing = {};
	for (const k of ['textX', 'textY', 'textWidth'] as const) if (set[k] !== undefined) place[k] = set[k];
	const d: Design = {
		template,
		layout: template,
		size,
		w,
		h,
		theme: pick('theme', set.theme ?? 'light', themeNames()),
		lockup: pick('lockup', set.lockup ?? 'accent', lockupNames().filter((l) => l !== 'mark')) as Design['lockup'],
		copy,
		samples,
		blocks: [],
		lead: 'headline',
		progress,
		logo: true,
		rules: true,
		seed: set.seed ?? 3,
		grain: set.grain ?? 100,
		shade: set.shade ?? 0,
		place,
		textSize: set.textSize,
		edits: set.edits ?? {},
	};
	d.blocks = blocksFor(d);
	return d;
}

const templatesWith = (slot: string) => TEMPLATES.filter((t) => imageDoc().templates[t].slots.includes(slot));

/** The words of an image: a tag, the headline and up to two notes, each with the size it starts at and its floor. */
export function blocksFor(d: Design): Block[] {
	const sm = smallest(d);
	const { area: S } = safeOf(d);
	const { w: W } = frameOf(d);
	const wide = S.w / S.h >= 1.4;
	const banner = S.w / S.h >= 2.3;
	// Large text (3:1 contrast, which *marked* words are set at) starts at 24 px of a 1200 px wide image.
	const large = /\*\S/.test(d.copy.headline ?? '');
	const min = large ? Math.max(1.35 * sm, (24 * W) / 1200) : 1.35 * sm;
	const base = d.layout === 'partner' ? 0.9 : 1;
	const u = unitOf(d);
	if (d.textSize !== undefined && d.textSize * u < min - 0.5) throw new Error(`--text-size ${d.textSize} is under the smallest readable headline here (${Math.ceil(min / u)}).`);
	const pref = d.textSize ? d.textSize * u : Math.max(min * 1.22, base * (banner ? S.h * 0.11 : wide ? S.h * 0.08 : S.w * 0.066));
	const center = d.layout === 'horizon' || d.layout === 'partner';
	const gap = Math.max(sm * 0.95, pref * 0.5);
	const b: Block[] = [];
	const add = (id: string, o: Partial<Block>) => {
		if (d.copy[id]?.trim()) b.push({ id, text: d.copy[id]!, face: 'mono', pref: sm * 1.08, min: sm, gap, ...o } as Block);
	};
	add('badge', { face: 'tag', pref: sm, align: center ? 'center' : 'left' });
	add('headline', { face: 'display', pref, min, gap: sm * 0.9 });
	const note = { measure: banner ? 44 : wide ? 26 : 30 };
	add('body', note);
	add('note2', { ...note, gap: gap * 0.9 });
	return b;
}

/** Reads a picture for a design (`none` or empty is no picture). */
export async function pictureAt(cwd: string, path: string | undefined, max = 1600): Promise<Picture | null> {
	if (!path || path === 'none') return null;
	return readPicture(cwd, path, max);
}

export type Format = 'png' | 'svg' | 'jpg' | 'webp' | 'pdf';
export const FORMATS: Format[] = ['png', 'svg', 'jpg', 'webp', 'pdf'];

/** Draws a design (laid out once) in each format. `scale` multiplies raster pixels; the SVG is at the frame size, without
 * the raster grain. */
export function drawFormats(d: Design, pictures: Pictures, formats: Format[], scale = 1, po: PaintOpts = {}): { files: Partial<Record<Format, Buffer>>; layers: DrawnLayer[]; width: number; height: number; notes?: string[] } {
	checkPictures(d, pictures);
	const plan = compose(d, pictures);
	const { w, h } = plan.frame;
	const files: Partial<Record<Format, Buffer>> = {};
	if (formats.some((f) => f !== 'svg')) {
		const s = surface(w, h, { scale });
		plan.paint(s.ctx, po);
		for (const f of formats) {
			if (f === 'png') files.png = toPng(s, { opaque: true });
			else if (f === 'jpg' || f === 'webp') files[f] = toLossy(s, f);
			else if (f === 'pdf') files.pdf = imagesToPdf([toRgb(s)], (w * 72) / 96);
		}
	}
	if (formats.includes('svg')) {
		const s = surface(w, h, { svg: true });
		plan.paint(s.ctx, { ...po, svg: true });
		files.svg = Buffer.from(toSvg(s));
	}
	return { files, layers: plan.layers, width: Math.round(w * scale), height: Math.round(h * scale), ...(plan.notes ? { notes: plan.notes } : {}) };
}

export function checkPictures(d: Design, pictures: Pictures) {
	if (pictures.picture && (d.layout === 'loader' || d.layout === 'plain' || d.size === 'avatar')) throw new Error(`The ${d.template} ${d.size === 'avatar' ? 'profile picture' : 'template'} holds no picture; --image goes with ${TEMPLATES.filter((t) => imageDoc().templates[t].picture).join(', ')}.`);
	if (pictures.partner && d.layout !== 'partner') throw new Error('--partner goes with the partner template.');
}

export type Rendered = { png?: Buffer; svg?: string; width: number; height: number; layers: DrawnLayer[] };

/** Draws a design as PNG and/or SVG. */
export function renderDesign(d: Design, pictures: Pictures = {}, opts: { png?: boolean; svg?: boolean; scale?: number } & PaintOpts = { png: true }): Rendered {
	const r = drawFormats(d, pictures, [...(opts.png !== false ? (['png'] as const) : []), ...(opts.svg ? (['svg'] as const) : [])], opts.scale ?? 1, { motion: opts.motion });
	return { png: r.files.png, svg: r.files.svg?.toString('utf8'), width: r.width, height: r.height, layers: r.layers };
}

/** The text slots each template draws (its flags). */
export const slotsOf = (t: Template) => imageDoc().templates[t].slots;

/** What `manifest` and `image --list` say about the templates. */
export function imageCatalog() {
	const doc = imageDoc();
	return {
		templates: TEMPLATES.map((id) => ({
			id,
			name: doc.templates[id].label,
			description: doc.templates[id].description,
			slots: slotsOf(id),
			required: doc.templates[id].required,
			sample: doc.templates[id].sample,
			sizes: sizesOf(id),
			layers: layersOf(id, slotsOf(id), doc.templates[id].picture),
			picture: doc.templates[id].picture ? 'image (any picture, in the drawing\'s place)' : 'none',
			partner: id === 'partner' ? 'partner (a logo file, only when passed)' : undefined,
		})),
		sizes: [...imageSizes(), { id: 'custom', group: 'custom', label: 'Custom', width: 0, height: 0, aliases: [], note: '--width and --height, 160 to 4000' }],
		sizeNotes: doc.sizeNotes,
		social: doc.social,
		formats: FORMATS,
		copyAliases: COPY_ALIASES,
		themes: Object.entries(doc.themes).map(([id, t]) => ({ id, label: t.label, description: t.description })),
		lockups: lockupNames().filter((l) => l !== 'mark'),
		notes: doc.notes,
	};
}
