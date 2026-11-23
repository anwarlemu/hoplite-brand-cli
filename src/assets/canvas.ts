import { readFileSync } from 'node:fs';
import { createCanvas, GlobalFonts, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import { colorHex } from '../lib/brand.js';
import { pkgPath } from '../lib/paths.js';
import { encodePng } from './png.js';
import { SvgRecorder } from './svg.js';

// The drawing surface every asset command uses: a 2D canvas (Skia, no browser) with the brand's faces registered,
// drawn in the frame's own pixels at any scale, written as PNG, JPEG or WebP (deterministic bytes, optional dpi) or as
// SVG (the same drawing calls recorded as SVG elements, text turned into outlines so the file needs no fonts).

export type Ctx = SKRSContext2D;
export type AnyCanvas = Canvas | { width: number; height: number };
export type Surface = { canvas: AnyCanvas; ctx: Ctx; rec?: SvgRecorder; width: number; height: number; scale: number; svg: boolean };
export type Fonts = { display: string; mono: string };

type FontDoc = { display: { family: string; files: Record<string, string> }; mono: { family: string; files: Record<string, string> } };

let fonts: Fonts | undefined;
/** Registers the brand faces once (brand/fonts/fonts.json) and returns the CSS family strings to draw with. */
export function brandFonts(): Fonts {
	if (fonts) return fonts;
	const doc = JSON.parse(readFileSync(pkgPath('brand', 'fonts', 'fonts.json'), 'utf8')) as FontDoc;
	for (const face of [doc.display, doc.mono]) for (const file of Object.values(face.files)) GlobalFonts.registerFromPath(pkgPath('brand', 'fonts', file), face.family);
	fonts = { display: `"${doc.display.family}"`, mono: `"${doc.mono.family}"` };
	return fonts;
}

/** A surface `width` by `height` frame pixels, drawn at `scale` (a PNG at 2 is twice the pixels). `svg` records the
 * drawing as SVG instead of pixels. */
export function surface(width: number, height: number, opts: { scale?: number; svg?: boolean } = {}): Surface {
	brandFonts();
	const scale = opts.scale ?? 1;
	const pw = Math.max(1, Math.round(width * scale));
	const ph = Math.max(1, Math.round(height * scale));
	if (opts.svg) {
		const rec = new SvgRecorder(pw, ph);
		return { canvas: { width: pw, height: ph }, ctx: rec.ctx, rec, width, height, scale, svg: true };
	}
	const canvas = createCanvas(pw, ph);
	const ctx = canvas.getContext('2d');
	ctx.setTransform(scale, 0, 0, scale, 0, 0);
	return { canvas, ctx, width, height, scale, svg: false };
}

/** A plain raster canvas in device pixels (masks, samples, cut-outs). */
export function scratch(width: number, height: number): { canvas: Canvas; ctx: Ctx } {
	brandFonts();
	const canvas = createCanvas(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
	return { canvas, ctx: canvas.getContext('2d') };
}

/** Straight RGBA pixels of a raster surface. */
export function pixelsOf(s: Pick<Surface, 'canvas'>): { data: Buffer; width: number; height: number } {
	const { width, height } = s.canvas;
	const img = (s.canvas as Canvas).getContext('2d').getImageData(0, 0, width, height);
	return { data: Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), width, height };
}

/** The surface as PNG: the same pixels always give the same bytes. `opaque` drops the alpha channel. */
export function toPng(s: Surface, opts: { dpi?: number; opaque?: boolean } = {}): Buffer {
	if (s.svg) throw new Error('This surface records SVG; draw again on a raster surface for PNG.');
	const px = pixelsOf(s);
	if (!opts.opaque) return encodePng(px.data, px.width, px.height, 4, opts.dpi);
	const rgb = Buffer.alloc(px.width * px.height * 3);
	for (let i = 0, j = 0; i < px.data.length; i += 4, j += 3) {
		rgb[j] = px.data[i]!;
		rgb[j + 1] = px.data[i + 1]!;
		rgb[j + 2] = px.data[i + 2]!;
	}
	return encodePng(rgb, px.width, px.height, 3, opts.dpi);
}

/** The surface as JPEG or WebP. */
export function toLossy(s: Surface, format: 'jpg' | 'webp'): Buffer {
	if (s.svg) throw new Error('This surface records SVG; draw again on a raster surface.');
	return format === 'jpg' ? (s.canvas as Canvas).toBuffer('image/jpeg', 92) : (s.canvas as Canvas).toBuffer('image/webp', 92);
}

/** The surface's pixels without alpha (a PDF page). */
export function toRgb(s: Surface): { rgb: Buffer; width: number; height: number } {
	const px = pixelsOf(s);
	const rgb = Buffer.alloc((px.data.length / 4) * 3);
	for (let i = 0, j = 0; i < px.data.length; i += 4, j += 3) {
		rgb[j] = px.data[i]!;
		rgb[j + 1] = px.data[i + 1]!;
		rgb[j + 2] = px.data[i + 2]!;
	}
	return { rgb, width: px.width, height: px.height };
}

/** The surface's pixels with their alpha apart (a PDF page that keeps its transparency). */
export function toRgba(s: Surface): { rgb: Buffer; alpha?: Buffer; width: number; height: number } {
	const px = pixelsOf(s);
	const alpha = Buffer.alloc(px.data.length / 4);
	for (let i = 0; i < alpha.length; i++) alpha[i] = px.data[i * 4 + 3]!;
	return { ...toRgb(s), alpha: alpha.every((a) => a === 255) ? undefined : alpha };
}

/** The surface as an SVG document. `physical` sets the root size in inches (print files). */
export function toSvg(s: Surface, physical?: { widthIn: number; heightIn: number }): string {
	if (!s.rec) throw new Error('This surface holds pixels; draw again with { svg: true } for SVG.');
	return s.rec.toString(physical);
}

/** A brand color by token name (`ink`, `ground`, `orange`, `text-muted`) as a canvas color, in the light theme or the
 * dark one (site.css). Hex passes through, so callers may hand a resolved value back in. Unknown names throw. */
export function tokenColor(name: string, theme: 'light' | 'dark' = 'light'): string {
	if (/^#[0-9a-f]{3,8}$/i.test(name) || /^rgba?\(/.test(name)) return name;
	const hex = colorHex(name.replace(/^--ds-color-/, ''), theme === 'dark' ? 'site-dark' : 'site');
	if (!hex) throw new Error(`Unknown color token \`${name}\`.`);
	if (hex.length === 9) {
		const n = (i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
		return `rgba(${n(1)}, ${n(3)}, ${n(5)}, ${Math.round((n(7) / 255) * 1000) / 1000})`;
	}
	return hex;
}

/** A token color at an opacity (0 to 1), as the brand's drawings set their lines: the ink at 60 percent. */
export function tokenAlpha(name: string, alpha: number, theme: 'light' | 'dark' = 'light'): string {
	const c = tokenColor(name, theme);
	const m = /^#([0-9a-f]{6})/i.exec(c);
	if (!m) return c;
	const n = Number.parseInt(m[1]!, 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.round(alpha * 1000) / 1000})`;
}

/** Perceived lightness of a hex color (0 black, 1 white), as the shader reads it. */
export function lightnessOf(hex: string): number {
	const n = Number.parseInt(hex.replace('#', '').slice(0, 6), 16);
	const lin = (c: number) => {
		const v = c / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	};
	return Math.cbrt(0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255));
}
