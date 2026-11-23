import { readFileSync } from 'node:fs';
import { pkgPath } from '../lib/paths.js';
import type { Ctx } from './canvas.js';
import type { Rect } from './scene.js';

// Text set the way the share images set it: the brand's display face or its mono, weight and tracking as on the
// brand's pages, lines wrapped (and balanced) at a width, never cut off. Copy with letters the brand's faces do not
// have is refused: another face would be off brand and would change from machine to machine.

export type TextStyle = {
	family: string;
	weight: number;
	size: number;
	/** Letter spacing in em (a label's 0.08). */
	tracking?: number;
	/** Line pitch as a multiple of the size. */
	leading?: number;
	color?: string;
	/** The color of *marked* words. */
	accent?: string;
	align?: 'left' | 'center' | 'right';
	caps?: boolean;
	/** Set every full line to the measure (only when no line opens up too far). */
	justify?: boolean;
	balance?: boolean;
};

export function setFont(ctx: Ctx, s: Pick<TextStyle, 'family' | 'weight' | 'size' | 'tracking'>) {
	ctx.font = `${s.weight} ${s.size}px ${s.family}`;
	ctx.letterSpacing = `${(s.tracking ?? 0) * s.size}px`;
}

// What the faces hold.

let covered: Map<string, (code: number) => boolean> | undefined;
/** Which characters each brand face has, from its own cmap table. */
function coverage(): Map<string, (code: number) => boolean> {
	if (covered) return covered;
	covered = new Map();
	const doc = JSON.parse(readFileSync(pkgPath('brand', 'fonts', 'fonts.json'), 'utf8')) as Record<string, { family: string; files?: Record<string, string> }>;
	for (const face of [doc.display!, doc.mono!]) {
		const has = Object.values(face.files!).map((f) => cmapOf(readFileSync(pkgPath('brand', 'fonts', f))));
		covered.set(`"${face.family}"`, (code) => has.every((h) => h(code)));
	}
	return covered;
}

function cmapOf(b: Buffer): (code: number) => boolean {
	const tables = b.readUInt16BE(4);
	let cmap = 0;
	for (let i = 0; i < tables; i++) if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = b.readUInt32BE(12 + i * 16 + 8);
	const ranges: [number, number][] = [];
	for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
		const at = cmap + b.readUInt32BE(cmap + 4 + i * 8 + 4);
		const format = b.readUInt16BE(at);
		if (format === 4) {
			const n = b.readUInt16BE(at + 6) / 2;
			for (let k = 0; k < n; k++) ranges.push([b.readUInt16BE(at + 16 + n * 2 + k * 2), b.readUInt16BE(at + 14 + k * 2)]);
		} else if (format === 12) {
			for (let k = 0; k < b.readUInt32BE(at + 12); k++) ranges.push([b.readUInt32BE(at + 16 + k * 12), b.readUInt32BE(at + 20 + k * 12)]);
		}
	}
	return (code) => code !== 0xffff && ranges.some(([a, z]) => code >= a && code <= z);
}

/** Throws when `text` has letters the face does not. `what` names the copy in the message. */
export function assertCovered(text: string, style: Pick<TextStyle, 'family' | 'caps'>, what: string) {
	const has = coverage().get(style.family);
	if (!has) return;
	const missing = [...new Set([...(style.caps ? text.toUpperCase() : text)].filter((c) => !/\s/.test(c) && !has(c.codePointAt(0)!)))];
	if (missing.length) throw new Error(`The ${what} has ${missing.length === 1 ? 'a character' : 'characters'} the brand's ${style.family.replaceAll('"', '')} does not: ${missing.slice(0, 8).join(' ')}. Another typeface would be off brand; write it without ${missing.length === 1 ? 'it' : 'them'}.`);
}

// Copy.

/** A word as runs of plain and accented text (an accent may end inside a word: *needs*.). */
export type Word = { runs: { text: string; hi: boolean }[] };

/** Splits copy into paragraphs of words. "*a phrase*" marks the accent; "\*" or a star on its own is a star to show. */
export function wordsOf(text: string): Word[][] {
	const STAR = '\u0000';
	const marked = text.replaceAll('\\*', STAR).replace(/\*(\S(?:[^*\n]*\S)?)\*/g, (_m, p: string) => `\u0001${p}\u0002`);
	let hi = false;
	return marked.split('\n').map((para) =>
		para
			.split(/\s+/)
			.filter(Boolean)
			.map((raw) => {
				const runs: Word['runs'] = [];
				let cur = '';
				const push = () => {
					if (cur) runs.push({ text: cur, hi });
					cur = '';
				};
				for (const ch of raw) {
					if (ch === '\u0001' || ch === '\u0002') {
						push();
						hi = ch === '\u0001';
					} else cur += ch === STAR ? '*' : ch;
				}
				push();
				return { runs };
			})
			.filter((w) => w.runs.length),
	);
}

/** Copy as it reads: marks gone, spaces single. */
export const plain = (text: string) => wordsOf(text).map((p) => p.map(wordText).join(' ')).filter(Boolean).join(' ');
const wordText = (w: Word) => w.runs.map((r) => r.text).join('');

export type Laid = { lines: { words: Word[]; widths: number[]; w: number; last: boolean }[]; size: number; width: number; height: number; measure: number; style: TextStyle; justified: boolean };

/** Lays copy out at a style in lines no wider than `measure`. `overflow` is whether a single word is wider. */
export function lay(ctx: Ctx, text: string, style: TextStyle, measure: number): Laid & { overflow: boolean } {
	setFont(ctx, style);
	const up = (w: Word): Word => (style.caps ? { runs: w.runs.map((r) => ({ ...r, text: r.text.toUpperCase() })) } : w);
	const paras = wordsOf(text).map((p) => p.map(up).map((w) => ({ w, width: ctx.measureText(wordText(w)).width })));
	const space = ctx.measureText(' ').width;
	const wrapAt = (max: number) => {
		const lines: Laid['lines'] = [];
		for (const para of paras) {
			let words: Word[] = [];
			let widths: number[] = [];
			let w = 0;
			const push = (last: boolean) => {
				lines.push({ words, widths, w, last });
				words = [];
				widths = [];
				w = 0;
			};
			for (const item of para) {
				const add = words.length ? space + item.width : item.width;
				if (words.length && w + add > max + 0.01) {
					push(false);
					w = item.width;
				} else w += add;
				words.push(item.w);
				widths.push(item.width);
			}
			push(true);
		}
		return lines;
	};
	let lines = wrapAt(measure);
	const overflow = lines.some((l) => l.w > measure + 0.5);
	const loose = style.justify && !lines.every((l) => l.last || (l.words.length > 1 && (measure - l.w) / (l.words.length - 1) < space * 0.9));
	if ((style.balance || loose) && lines.length > 1 && !overflow) {
		// The narrowest measure with as many lines: no word left alone on the last line.
		let lo = measure * 0.4;
		let hi = measure;
		for (let i = 0; i < 18; i++) {
			const mid = (lo + hi) / 2;
			const t = wrapAt(mid);
			if (t.length <= lines.length && t.every((l) => l.w <= mid + 0.5)) hi = mid;
			else lo = mid;
		}
		lines = wrapAt(hi);
	}
	const width = Math.max(0, ...lines.map((l) => l.w));
	ctx.letterSpacing = '0px';
	const justified = !!style.justify && !loose && lines.length > 1;
	return { lines, size: style.size, width: justified ? measure : width, height: lines.length * style.size * (style.leading ?? 1.2), measure, style, justified, overflow };
}

export const linesText = (l: Laid) => l.lines.map((x) => x.words.map(wordText).join(' ')).filter(Boolean);

/* The baseline of a line set at `size` with line height `lh`, as CSS sets it. */
function baselineIn(ctx: Ctx, lineTop: number, size: number, lh: number) {
	const m = ctx.measureText('Hg');
	const asc = m.fontBoundingBoxAscent || size * 0.9;
	const desc = m.fontBoundingBoxDescent || size * 0.22;
	return lineTop + (size * lh - (asc + desc)) / 2 + asc;
}

/** The box of each line of laid copy set in a column `width` wide with its top left at (x, y). */
export function lineBoxes(l: Laid, x: number, y: number, width: number): Rect[] {
	const s = l.style;
	const lh = s.size * (s.leading ?? 1.2);
	return l.lines.map((line, i) => {
		const w = l.justified && !line.last ? l.measure : line.w;
		const lx = s.align === 'center' ? x + (width - w) / 2 : s.align === 'right' ? x + width - w : x;
		return { x: lx, y: y + i * lh + (lh - s.size) / 2, w, h: s.size };
	}).filter((r) => r.w > 0);
}

/** Draws laid copy in a column `width` wide with its top left at (x, y). */
export function drawLaid(ctx: Ctx, l: Laid, x: number, y: number, width = l.width) {
	const s = l.style;
	const lh = s.size * (s.leading ?? 1.2);
	setFont(ctx, s);
	ctx.textBaseline = 'alphabetic';
	ctx.textAlign = 'left';
	const space = ctx.measureText(' ').width;
	l.lines.forEach((line, i) => {
		const base = baselineIn(ctx, y + i * lh, s.size, s.leading ?? 1.2);
		const gap = l.justified && !line.last ? (l.measure - line.widths.reduce((a, b) => a + b, 0)) / Math.max(1, line.words.length - 1) : space;
		let px = s.align === 'center' ? x + (width - line.w) / 2 : s.align === 'right' ? x + width - line.w : x;
		line.words.forEach((w, j) => {
			let rx = px;
			for (const run of w.runs) {
				ctx.fillStyle = run.hi && s.accent ? s.accent : (s.color ?? '#000000');
				ctx.fillText(run.text, rx, base);
				rx += ctx.measureText(run.text).width;
			}
			px += line.widths[j]! + gap;
		});
	});
	ctx.letterSpacing = '0px';
}

/** Lays copy out and steps the size down (to `minScale` of it) until it takes at most `maxLines` lines and no word
 * overflows. Throws when it cannot fit, so copy is never cut off. */
export function fit(ctx: Ctx, text: string, style: TextStyle, max: number, maxLines = 99, minScale = 0.5, what = 'text', maxHeight = Infinity): Laid {
	assertCovered(plain(text), style, what);
	for (let size = style.size; size >= style.size * minScale - 0.01; size -= Math.max(0.5, style.size / 40)) {
		const l = lay(ctx, text, { ...style, size }, max);
		if (l.lines.length <= maxLines && !l.overflow && l.height <= maxHeight) return l;
	}
	throw new Error(`The ${what} (${plain(text).length} characters) is too long for this layout: at ${Math.round(style.size * minScale)}px, its smallest readable size, it does not fit ${Math.round(max)}px across${maxLines < 99 ? ` in ${maxLines} line${maxLines === 1 ? '' : 's'}` : ''}. Shorten it.`);
}
