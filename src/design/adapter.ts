import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { brandFonts, surface } from '../assets/canvas.js';
import { layersOf } from '../assets/compose.js';
import { deckDoc, slideDesign, slideLayers, slideTypes, type SlideType } from '../assets/deck.js';
import { COPY_ALIASES, designOf, drawFormats, imageSizes, sizesOf, type Format as ImageFormat, type Settings } from '../assets/image.js';
import { drawItem, findItem, merchDoc, merchItems, PX_PER_IN, renderItem } from '../assets/merch.js';
import { colorsOf, imageDoc, TEMPLATES, themeNames, type Template } from '../assets/og.js';
import { readPicture, type Picture } from '../assets/picture.js';
import { encode, hasFfmpeg, videoDoc, videoFrames, videoPlan, videoStill, videoTemplates, type VideoOptions, type VideoTemplate } from '../assets/video.js';
import { plain } from '../assets/text.js';
import { BLOCKS, composePlan, recipeFor } from '../assets/blocks.js';
import { SECTIONS, writePage } from '../assets/page.js';
import { blockRects } from './compose.js';
import { surface as drawSurface, toLossy, toRgb, toSvg as svgOf, toPng as pngOf } from '../assets/canvas.js';
import { imagesToPdf } from '../assets/pdf.js';
import { buildIllustration, illustrateData } from '../illustrate/build.js';
import { brand } from '../lib/brand.js';
import { sheetCanvas, type Painter } from './sheet.js';
import type { Adapter, DesignDoc, DrawnLayer, TemplateInfo } from './types.js';

// The one part of `design` that belongs to this brand's engine: its templates as data, and a document drawn by the same
// functions the image, deck, merch, illustrate and video commands use, so a design without edits is their picture, byte
// for byte.

const RASTER: NonNullable<TemplateInfo['formats']> = ['png', 'svg', 'jpg', 'webp', 'pdf'];
/** The words are a stack and the drawing takes the room they leave: what gives way when a part changes. */
const STACK = ['badge', 'number', 'headline', 'quote', 'stat', 'body', 'note2', 'attribution', ...Array.from({ length: 6 }, (_, i) => `item-${i + 1}`)];
const REFLOWS: TemplateInfo['reflows'] = Object.fromEntries([...STACK, 'logo', 'art'].map((id) => [id, [...STACK.filter((x) => x !== id), 'art', 'picture', 'loader', 'partner-name', 'partner']]));
const SLIDE = 'slide-';
const ILLUSTRATION = 'illustration-';
const VIDEO = 'video-';
const PARTNER_LOGO = 'partner-logo';
const templateFrom = (id: string) => (id === PARTNER_LOGO ? 'partner' : id) as Template;

let grounds: Record<string, string> | undefined;
const groundsOf = () => (grounds ??= Object.fromEntries(themeNames().map((t) => [t, colorsOf(t).bg])));

function imageTemplates(): TemplateInfo[] {
	// A partner's logo file takes its name's place, so it is a layout of its own here.
	return [...TEMPLATES.map((id) => ({ id: id as string, from: id })), { id: PARTNER_LOGO, from: 'partner' as Template }].map(({ id, from }) => {
		const t = imageDoc().templates[from];
		const slots = t.slots.filter((s) => id !== PARTNER_LOGO || s !== 'partner-name');
		return {
			id,
			kind: 'image' as const,
			description: id === PARTNER_LOGO ? "The partner layout with the partner's logo file in place of its name." : t.description,
			sizes: [...sizesOf(from), 'custom'],
			themes: themeNames(),
			copy: slots.map((s) => ({ id: s, ...(t.required.includes(s) ? { required: true } : {}) })),
			images: [...(t.picture ? [{ id: 'picture' }] : []), ...(id === PARTNER_LOGO ? [{ id: 'partner', required: true }] : [])],
			options: [{ id: 'lockup', values: ['accent', 'ink'] }, ...(t.picture ? [{ id: 'shade', range: [0, 92] as [number, number], description: 'how far the picture is darkened' }] : []), ...(id === 'loader' ? [{ id: 'progress', range: [0, 100] as [number, number], description: 'how far along; the figure is drawn when it is set' }] : [])],
			layers: [...layersOf(from, [...slots, ...(id === 'loader' ? ['progress'] : [])], t.picture), ...(id === PARTNER_LOGO ? [{ id: 'partner', can: {} }] : [])],
			grounds: groundsOf(),
			formats: RASTER,
			reflows: REFLOWS,
		};
	});
}

function slideTemplates(): TemplateInfo[] {
	return slideTypes().map((id) => {
		const s = deckDoc().slides[id];
		return {
			id: `${SLIDE}${id}`,
			kind: 'slide',
			description: s.description,
			sizes: ['slide'],
			themes: themeNames(),
			copy: s.slots.map((k) => ({ id: k, ...(s.required.includes(k) ? { required: true } : {}), ...(k === 'items' ? { description: 'up to six points separated by |' } : {}) })),
			images: id === 'image' ? [{ id: 'picture' }] : [],
			options: [],
			layers: slideLayers(id),
			grounds: groundsOf(),
			formats: RASTER,
			reflows: REFLOWS,
			layouts: [id, `${id} slide`],
		};
	});
}

function merchTemplates(): TemplateInfo[] {
	const light = colorsOf('light');
	return merchItems().map((i) => ({
		id: i.id,
		kind: 'merch',
		description: `${i.name}: ${i.size[0]} by ${i.size[1]} in, ${i.method}. Print file.`,
		sizes: ['print'],
		themes: i.variants,
		copy: [...new Set(i.layers.flatMap((l) => (l.type === 'text' ? [l.slot] : [])))].map((id) => ({ id })),
		images: i.layers.some((l) => l.type === 'art' && l.picture) ? [{ id: 'picture' }] : [],
		options: [],
		layers: [],
		grounds: Object.fromEntries(i.variants.flatMap((v) => (merchDoc().variants[v]!.ground ? [[v, colorsOf(merchDoc().variants[v]!.theme!).bg]] : [[v, light.bg]]))),
		formats: ['png', 'svg', 'pdf'],
	}));
}

function illustrationTemplates(): TemplateInfo[] {
	const d = illustrateData();
	return Object.entries(d.subjects).map(([id, s]) => ({
		id: `${ILLUSTRATION}${id}`,
		kind: 'illustration',
		description: `The ${id} drawing on its own.`,
		sizes: ['drawing', ...imageSizes().map((x) => x.id), 'custom'],
		themes: Object.keys(d.palettes),
		copy: id === 'loader' ? [{ id: 'label' }] : [],
		images: s.picture ? [{ id: 'picture', required: true }] : [],
		options: [
			...(['globe', 'dome', 'cube'].includes(id) ? [{ id: 'nodes', range: [0, 12] as [number, number] }] : []),
			...(['globe', 'dome'].includes(id) ? [{ id: 'tilt', range: [0, 90] as [number, number] }] : []),
			...(id === 'loader' ? [{ id: 'progress', range: [0, 100] as [number, number] }] : []),
			...(id === 'window' ? [{ id: 'shade', range: [0, 92] as [number, number] }] : []),
		],
		layers: [],
		grounds: Object.fromEntries(Object.entries(d.palettes).map(([k, p]) => [k, colorsOf(p.theme).bg])),
		formats: ['png', 'svg'],
	}));
}

function videoInfos(): TemplateInfo[] {
	return videoTemplates().map((id) => {
		const v = videoDoc().templates[id];
		const t = imageDoc().templates[v.from];
		return {
			id: `${VIDEO}${id}`,
			kind: 'video',
			description: v.description,
			sizes: Object.keys(videoDoc().sizes),
			themes: themeNames(),
			copy: t.slots.filter((s) => s !== 'number').map((s) => ({ id: s })),
			images: t.picture ? [{ id: 'picture' }] : [],
			options: [{ id: 'seconds', range: [2, 20] }, { id: 'still', range: [0, 20], description: 'the second the PNG shows' }, ...(id === 'loader' ? [{ id: 'progress', range: [0, 100] as [number, number] }] : [])],
			layers: [],
			grounds: groundsOf(),
			formats: ['png', 'mp4'],
		};
	});
}

let all: TemplateInfo[] | undefined;
const templates = () => (all ??= [...imageTemplates(), ...slideTemplates(), ...merchTemplates(), ...illustrationTemplates(), ...videoInfos()]);

function defaults(template: string, size: string): Pick<DesignDoc, 'size' | 'theme' | 'seed' | 'options'> {
	if (template === 'compose') {
		const d = imageDoc().sizes[size];
		return { size: { id: size, width: d?.w ?? 1200, height: d?.h ?? 630 }, theme: 'light', seed: 3, options: {} };
	}
	const info = templates().find((t) => t.id === template)!;
	const dims = imageDoc().sizes[size];
	const at = (id: string, width: number, height: number) => ({ id, width, height });
	switch (info.kind) {
		case 'slide':
			return { size: at('slide', deckDoc().width, deckDoc().height), theme: deckDoc().slides[template.slice(SLIDE.length) as SlideType].theme, seed: 3, options: {} };
		case 'merch': {
			const i = findItem(template);
			const art = i.layers.find((l) => l.type === 'art');
			return { size: at('print', Math.round((i.size[0] + 2 * i.bleed) * PX_PER_IN), Math.round((i.size[1] + 2 * i.bleed) * PX_PER_IN)), theme: i.variants[0]!, ...(art && art.type === 'art' ? { seed: art.seed } : {}), options: {} };
		}
		case 'illustration': {
			const [w, h] = illustrateData().subjects[template.slice(ILLUSTRATION.length)]!.size;
			return { size: dims ? at(size, dims.w, dims.h) : at(size, w, h), theme: 'light', ...(/globe|dome|cube/.test(template) ? { seed: 3 } : {}), options: {} };
		}
		case 'video': {
			const [w, h] = videoDoc().sizes[size] ?? [1080, 1080];
			const t = template.slice(VIDEO.length) as VideoTemplate;
			return { size: at(size, w, h), theme: 'light', ...(t === 'loader' ? {} : { seed: 3 }), options: { seconds: videoDoc().templates[t].seconds, still: 2 } };
		}
		default:
			return { size: at(size, dims?.w ?? 1200, dims?.h ?? 630), theme: 'light', ...(template === 'loader' || size === 'avatar' ? {} : { seed: 3 }), options: { lockup: 'accent' } };
	}
}

type Out = { files: Record<string, Uint8Array>; layers: DrawnLayer[]; notes?: string[] };

async function render(doc: DesignDoc, dir: string, out: { formats: string[]; scale: number }): Promise<Out> {
	const picture = doc.images.picture && doc.images.picture !== 'none' ? await readPicture(dir, doc.images.picture, doc.kind === 'merch' ? 2400 : 1600) : null;
	const formats = out.formats as ImageFormat[];
	if (doc.template === 'compose') return renderCompose(doc, dir, formats, out.scale);
	const seed = doc.seed === undefined ? {} : { seed: Math.max(1, doc.seed) };
	switch (doc.kind) {
		case 'image': {
			const partner = doc.images.partner ? await readPicture(dir, doc.images.partner, 800) : null;
			const custom = doc.size.id === 'custom';
			const set: Settings = { ...doc.copy, theme: doc.theme, ...seed, ...doc.options, edits: doc.layers };
			const d = designOf({ template: templateFrom(doc.template), size: doc.size.id, ...(custom ? { width: doc.size.width, height: doc.size.height } : {}), set, partner: !!partner });
			return drawn(drawFormats(d, { picture, partner }, formats, out.scale));
		}
		case 'slide': {
			const d = slideDesign({ type: doc.template.slice(SLIDE.length), theme: doc.theme, ...seed, ...doc.copy, edits: doc.layers });
			return drawn(drawFormats(d, { picture }, formats, out.scale));
		}
		case 'merch': {
			const item = findItem(doc.template);
			const req = { variant: doc.theme, slots: doc.copy, picture, ...seed };
			if (!formats.length) return { files: {}, layers: drawItem(surface(doc.size.width, doc.size.height, { svg: true }).ctx, item, req).layers };
			const r = renderItem(item, { ...req, dpi: Math.round(PX_PER_IN * out.scale), png: formats.includes('png'), svg: formats.includes('svg'), pdf: formats.includes('pdf') });
			return { files: kept({ png: r.png, svg: r.svg ? Buffer.from(r.svg) : undefined, pdf: r.pdf }), layers: r.layers };
		}
		case 'illustration': {
			const r = buildIllustration({ subject: doc.template.slice(ILLUSTRATION.length), picture, settings: { width: doc.size.width, height: doc.size.height, palette: doc.theme, ...seed, ...(doc.options as Record<string, number>), ...(doc.copy.label ? { label: doc.copy.label } : {}) }, svg: formats.includes('svg'), png: formats.includes('png'), scale: 2 * out.scale });
			return { files: kept({ png: r.png, svg: r.svg ? Buffer.from(r.svg) : undefined }), layers: r.layers };
		}
		case 'video':
			return video(doc, picture, out);
	}
}

async function renderCompose(doc: DesignDoc, dir: string, formats: ImageFormat[], scale: number): Promise<Out> {
	const pics: Record<string, Picture | null> = {};
	for (const { block } of blockRects(doc)) if (block.type === 'picture' && doc.images[block.id] && doc.images[block.id] !== 'none') pics[block.id] = await readPicture(dir, doc.images[block.id]!, 1600);
	const plan = composePlan(doc, pics);
	const { width: W, height: H } = doc.size;
	const files: Record<string, Uint8Array> = {};
	if (formats.some((f) => f !== 'svg')) {
		const s = drawSurface(W, H, { scale });
		plan.paint(s.ctx);
		for (const f of formats) {
			if (f === 'png') files.png = pngOf(s, { opaque: true });
			else if (f === 'jpg' || f === 'webp') files[f] = toLossy(s, f);
			else if (f === 'pdf') files.pdf = imagesToPdf([toRgb(s)], (W * 72) / 96);
		}
	}
	if (formats.includes('svg')) {
		const s = drawSurface(W, H, { svg: true });
		plan.paint(s.ctx, true);
		files.svg = Buffer.from(svgOf(s));
	}
	return { files, layers: plan.layers };
}

const kept = (files: Record<string, Uint8Array | undefined>) => Object.fromEntries(Object.entries(files).filter((e): e is [string, Uint8Array] => !!e[1]));
const drawn = (r: { files: Partial<Record<string, Uint8Array>>; layers: DrawnLayer[]; notes?: string[] }): Out => ({ files: kept(r.files), layers: r.layers, ...(r.notes ? { notes: r.notes } : {}) });

async function video(doc: DesignDoc, picture: Picture | null, out: { formats: string[] }): Promise<Out> {
	const template = doc.template.slice(VIDEO.length) as VideoTemplate;
	const { seconds, still, progress } = doc.options as Record<string, number>;
	const o: VideoOptions = { template, size: doc.size.id, theme: doc.theme, seed: doc.seed === undefined ? undefined : Math.max(1, doc.seed), seconds, set: { ...doc.copy, ...(progress === undefined ? {} : { progress }) }, pictures: { picture } };
	const { plan } = videoPlan(o);
	const files: Record<string, Uint8Array> = {};
	if (out.formats.includes('png')) files.png = videoStill(o, Math.min(still ?? 2, seconds ?? 2)).png;
	if (out.formats.includes('mp4')) {
		if (!hasFfmpeg()) throw new Error('MP4 needs ffmpeg on the PATH.');
		const dir = mkdtempSync(join(tmpdir(), 'design-'));
		try {
			const path = join(dir, 'video.mp4');
			const fps = videoDoc().fps;
			function* raw() {
				for (const f of videoFrames({ ...o, fps })) yield f.rgba;
			}
			await encode(raw(), { width: doc.size.width, height: doc.size.height, fps, outputs: [{ path, format: 'mp4' }] });
			files.mp4 = readFileSync(path);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	}
	return { files, layers: plan.layers };
}

export const adapter: Adapter = {
	brand: brand().bin,
	templates,
	defaults,
	render,
	compose: {
		blocks: () => BLOCKS,
		themes: themeNames(),
		grounds: groundsOf(),
		sizes: [...imageSizes().map((s) => s.id), 'custom'],
		formats: RASTER,
		recipe: recipeFor,
	},
	page: { sections: () => SECTIONS, flavors: ['react', 'html'], write: writePage },
	sample(template) {
		const info = templates().find((t) => t.id === template)!;
		const pick = (from: Record<string, string>) => Object.fromEntries(Object.entries(from).filter(([k]) => info.copy.some((c) => c.id === k)));
		if (info.kind === 'image') return pick(imageDoc().templates[templateFrom(template)].sample);
		if (info.kind === 'slide') return pick(deckDoc().slides[template.slice(SLIDE.length) as SlideType].sample);
		if (info.kind === 'video') return pick(imageDoc().templates[videoDoc().templates[template.slice(VIDEO.length) as VideoTemplate].from].sample);
		if (info.kind === 'merch') return pick(merchDoc().sample);
		return {};
	},
	words: (text) => plain(text),
	colors: () => [...new Set(themeNames().flatMap((t) => [colorsOf(t).bg, colorsOf(t).ink, colorsOf(t).muted, colorsOf(t).node]))],
	aliases: {
		sizes: Object.fromEntries(imageSizes().flatMap((s) => s.aliases.map((a) => [a, s.id]))),
		themes: { dark: 'night', white: 'light' },
		copy: { ...COPY_ALIASES, footer: 'foot-left', address: 'foot-left', page: 'number' },
		layers: { art: 'loader', bar: 'loader', globe: 'art', dome: 'art', cube: 'art', drawing: 'art', lockup: 'logo', horse: 'logo', tag: 'badge', note: 'body', title: 'headline', footer: 'foot-left', address: 'foot-left', lines: 'rules', frame: 'rules', url: 'foot-left', tagline: 'foot-right' },
	},
};

/** Contact sheets, labeled in the display face. */
export const paint: Painter = (s) => sheetCanvas(s, { createCanvas, loadImage }, brandFonts().display.replaceAll('"', ''));
