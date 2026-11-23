import { readFileSync } from 'node:fs';
import type { Anchor, DrawnLayer, LayerEdit, Rect } from '../design/types.js';
import { pkgPath } from '../lib/paths.js';
import { tokenAlpha, tokenColor } from './canvas.js';
import { pick } from './io.js';

// A share image or social post as data (brand/assets/image.json, from the brand's own social tool): its template, its
// size, its theme, the copy that was passed and the changes made to its layers. src/assets/compose.ts lays it out.

export type { Anchor, DrawnLayer, LayerEdit, Rect } from '../design/types.js';

export type Template = 'globe' | 'cube' | 'horizon' | 'banner' | 'loader' | 'logo' | 'partner';
export const TEMPLATES: Template[] = ['globe', 'cube', 'horizon', 'banner', 'loader', 'logo', 'partner'];
/** How a design is arranged: a template's own way, or `plain` (words and rules, no drawing: some slides). */
export type Layout = Template | 'plain';

type ThemeDoc = { label: string; mode: 'light' | 'dark'; bg: string; ink: string; muted: string; line: [string, number]; grid: [string, number]; node: string; description: string };
export type SizeDoc = { label: string; w: number; h: number; group: string; aliases?: string[]; shown: number; maxBytes: number; safe?: [number, number, number, number]; profile?: [number, number, number, number]; corner?: [number, number, number, number]; circle?: boolean; only?: Template[]; note?: string };
type TemplateDoc = { label: string; description: string; slots: string[]; required: string[]; sample: Record<string, string>; picture: boolean };
export type ImageDoc = { themes: Record<string, ThemeDoc>; notes: string[]; sizes: Record<string, SizeDoc>; sizeNotes: string; social: string[]; foot: { left: string }; templates: Record<Template, TemplateDoc> };

let doc: ImageDoc | undefined;
export const imageDoc = (): ImageDoc => (doc ??= JSON.parse(readFileSync(pkgPath('brand', 'assets', 'image.json'), 'utf8')) as ImageDoc);
export const themeNames = () => Object.keys(imageDoc().themes);

/** Where a person put the words, as shares of the frame (the social tool's dragging). */
export type Placing = { textX?: number; textY?: number; textWidth?: number };

export type Design = {
	/** What it is called in messages: the image template or the slide type. */
	template: string;
	layout: Layout;
	size: string;
	w: number;
	h: number;
	theme: string;
	lockup: 'accent' | 'ink';
	/** Only the copy that was passed (or asked for with sample). */
	copy: Record<string, string>;
	/** The copy that is the sample's. */
	samples?: string[];
	/** The words in the stack, in order, with their sizes; blocksFor makes them. */
	blocks: import('./compose.js').Block[];
	/** The block a person means by "the text": the headline, a quote, a stat. */
	lead: string;
	/** Where a number goes: the band under the rule, or the top of the stack (a section slide). */
	numberAt?: 'band' | 'stack';
	progress?: number;
	logo: boolean;
	rules: boolean;
	seed: number;
	grain: number;
	shade: number;
	place: Placing;
	textSize?: number;
	edits: Record<string, LayerEdit>;
};

export const clampDim = (n: number) => Math.round(Math.min(4000, Math.max(160, n || 0)));

export function frameOf(d: Pick<Design, 'size' | 'w' | 'h'>) {
	const s = imageDoc().sizes[d.size];
	return s ? { w: s.w, h: s.h } : { w: clampDim(d.w), h: clampDim(d.h) };
}

/** One unit: a pixel of the 1200 by 630 link preview, grown with the area. */
export function unitOf(d: Pick<Design, 'size' | 'w' | 'h'>) {
	const { w, h } = frameOf(d);
	return Math.sqrt((w * h) / (1200 * 630));
}

export type Colors = { bg: string; ink: string; muted: string; line: string; grid: string; node: string; dark: boolean };

/** A theme's colors, resolved from tokens in its mode. */
export function colorsOf(theme: string): Colors {
	const t = imageDoc().themes[pick('theme', theme, themeNames())]!;
	const m = t.mode;
	return { bg: tokenColor(t.bg, m), ink: tokenColor(t.ink, m), muted: tokenColor(t.muted, m), line: tokenAlpha(t.line[0], t.line[1], m), grid: tokenAlpha(t.grid[0], t.grid[1], m), node: tokenColor(t.node, m), dark: m === 'dark' };
}
