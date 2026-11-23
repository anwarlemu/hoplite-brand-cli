import { readFileSync } from 'node:fs';
import { pkgPath } from '../lib/paths.js';
import { compose, layersOf, smallest, type Block, type Pictures } from './compose.js';
import { surface, toPng, toRgb, toSvg, type Ctx } from './canvas.js';
import { pick } from './io.js';
import { themeNames, unitOf, type Design, type DrawnLayer, type Layout, type LayerEdit, type Template } from './og.js';
import type { Picture } from './picture.js';

// Deck slides at 1920 by 1080 (brand/assets/deck.json). Each type is laid out as one of the share image templates is,
// with the slide's own words in the stack: the title in light Chakra Petch, notes and attributions in Kode Mono
// capitals, cog nodes as bullets, and the rules, drawings and lockup the template draws.

export type SlideType = 'cover' | 'section' | 'statement' | 'bullets' | 'stat' | 'quote' | 'image' | 'end';
type SlideDoc = { name: string; from: Template; layout: Layout; description: string; theme: string; slots: string[]; required: string[]; sample: Record<string, string> };
type DeckDoc = { width: number; height: number; shown: number; slides: Record<SlideType, SlideDoc> };

let doc: DeckDoc | undefined;
export const deckDoc = (): DeckDoc => (doc ??= JSON.parse(readFileSync(pkgPath('brand', 'assets', 'deck.json'), 'utf8')) as DeckDoc);
export const slideTypes = () => Object.keys(deckDoc().slides) as SlideType[];

export type Slide = { type: string; theme?: string; seed?: number; sample?: boolean; edits?: Record<string, LayerEdit>; picture?: Picture | null } & Record<string, unknown>;

export function deckCatalog() {
	const d = deckDoc();
	return {
		size: { width: d.width, height: d.height },
		slides: slideTypes().map((id) => {
			const s = d.slides[id];
			return { id, name: s.name, from: s.from, description: s.description, theme: s.theme, slots: s.slots, required: s.required, sample: s.sample, layers: slideLayers(id) };
		}),
		aliases: { title: 'headline (the quote on a quote slide)', note: 'body' },
		themes: themeNames(),
	};
}

const leadOf = (t: SlideType) => (t === 'stat' || t === 'quote' ? t : 'headline');

/** The layers a slide type can draw. */
export function slideLayers(id: SlideType) {
	const s = deckDoc().slides[id];
	const ids = s.slots.flatMap((k) => (k === 'items' ? Array.from({ length: 6 }, (_, i) => `item-${i + 1}`) : k === 'url' ? ['foot-left'] : k === 'tagline' ? ['foot-right'] : [k]));
	return layersOf(s.layout, ids, id === 'image', leadOf(id));
}

const RESERVED = ['type', 'theme', 'seed', 'picture', 'image', 'sample', 'edits'];

/** The copy a slide was given, by its own slot names. Unknown slots, and a slide without what it needs, throw. */
export function slotsFor(type: SlideType, given: Record<string, unknown>): { copy: Record<string, string>; samples: string[] } {
	const s = deckDoc().slides[type];
	const copy: Record<string, string> = {};
	const samples: string[] = [];
	for (const [k, v] of Object.entries(given)) {
		if (RESERVED.includes(k) || v === undefined) continue;
		const key = (k === 'title' || k === 'headline') && type === 'quote' ? 'quote' : k === 'title' ? 'headline' : k === 'note' ? 'body' : k === 'body' && type === 'quote' ? 'attribution' : k;
		if (!s.slots.includes(key)) throw new Error(`A ${type} slide does not take "${k}". It takes ${s.slots.map((x) => `"${x}"`).join(', ')}.`);
		if (copy[key] !== undefined) throw new Error(`A ${type} slide was given "${key}" twice (as "${k}").`);
		if (Array.isArray(v) && v.every((x) => typeof x === 'string')) copy[key] = v.join(' | ');
		else if (typeof v === 'string') copy[key] = v;
		else throw new Error(`A ${type} slide's "${k}" takes text.`);
	}
	if (given.sample)
		for (const [k, v] of Object.entries(s.sample))
			if (copy[k] === undefined) {
				copy[k] = v;
				samples.push(k);
			}
	for (const r of s.required) if (!copy[r]?.trim()) throw new Error(`A ${type} slide needs "${r}"${r === 'headline' ? ' (or "title")' : ''}. Sample copy fills it in with --sample (or "sample": true).`);
	return { copy, samples };
}

/** A slide as a design: its words, sized for a room, in its template's layout. */
export function slideDesign(slide: Slide): Design {
	const type = pick('slide type', slide.type, slideTypes());
	const def = deckDoc().slides[type];
	const { copy, samples } = slotsFor(type, slide);
	const W = deckDoc().width;
	const H = deckDoc().height;
	const at = { size: 'custom', w: W, h: H };
	const u = unitOf(at);
	const sm = smallest({ ...at, shown: deckDoc().shown });
	const head = H * 0.076;
	const min = sm * 1.35;
	const c: Record<string, string> = { ...copy };
	if (copy.url !== undefined) c['foot-left'] = copy.url;
	if (copy.tagline !== undefined) c['foot-right'] = copy.tagline;
	const blocks: Block[] = [];
	const add = (id: string, o: Partial<Block>) => {
		if (copy[id]?.trim()) blocks.push({ id, text: copy[id]!, face: 'mono', pref: sm * 1.05, min: sm, gap: 34 * u, ...o } as Block);
	};
	const center = def.layout === 'horizon';
	if (type === 'section') add('number', { pref: head * 0.42, min: sm, muted: true });
	if (type === 'stat') add('stat', { face: 'display', pref: head * 2.6, min: head * 1.1, leading: 1 });
	add('badge', { face: 'tag', pref: sm, align: center ? 'center' : 'left' });
	add('headline', { face: 'display', pref: head, min, gap: type === 'stat' ? 18 * u : 24 * u });
	add('quote', { face: 'display', pref: head * 1.06, min });
	if (type === 'quote' && copy.quote && !/^[“"]/.test(copy.quote.trim())) {
		blocks[0]!.text = `“${copy.quote.trim()}”`;
		blocks[0]!.raw = copy.quote;
	}
	add('attribution', { muted: true, gap: 48 * u });
	const items = (copy.items ?? '').split('|').map((x) => x.trim()).filter(Boolean);
	if (items.length > 6) throw new Error(`A bullets slide holds up to 6 points; it was given ${items.length}. Split it.`);
	items.forEach((text, i) => blocks.push({ id: `item-${i + 1}`, slot: 'items', text, face: 'bullet', pref: head * 0.62, min: sm * 1.1, gap: i ? head * 0.4 : 52 * u, leading: 1.25 }));
	add('body', { measure: 30 });
	add('note2', { measure: 30 });
	return {
		template: `${type} slide`,
		layout: def.layout,
		...at,
		theme: pick('theme', slide.theme ?? def.theme, themeNames()),
		lockup: 'accent',
		copy: c,
		samples: samples.flatMap((s) => (s === 'url' ? ['foot-left'] : s === 'tagline' ? ['foot-right'] : [s])),
		blocks,
		lead: leadOf(type),
		numberAt: 'stack',
		logo: true,
		rules: true,
		seed: slide.seed ?? 3,
		grain: 100,
		shade: 0,
		place: {},
		edits: slide.edits ?? {},
	};
}

const picturesOf = (s: Slide): Pictures => ({ picture: s.picture ?? null });

/** Draws one slide on a 1920 by 1080 context. */
export function drawSlide(ctx: Ctx, slide: Slide, opts: { svg?: boolean } = {}) {
	compose(slideDesign(slide), picturesOf(slide)).paint(ctx, opts);
}

export type SlideRender = { png?: Buffer; svg?: string; jpg?: Buffer; rgb?: Buffer; width: number; height: number; layers: DrawnLayer[] };

/** One slide as PNG (and the RGB pixels a PDF page wants) and SVG. */
export function renderSlide(slide: Slide, opts: { png?: boolean; svg?: boolean; scale?: number } = { png: true }): SlideRender {
	const plan = compose(slideDesign(slide), picturesOf(slide));
	const { w, h } = plan.frame;
	const k = opts.scale ?? 1;
	const out: SlideRender = { width: w * k, height: h * k, layers: plan.layers };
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
