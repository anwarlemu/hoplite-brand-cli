import type { BlockInfo, ComposeBlock, DesignDoc, DesignState } from '../design/types.js';
import { blockRects, gridOf } from '../design/compose.js';
import { brandFonts, scratch, tokenAlpha, type Ctx } from './canvas.js';
import { smallest, union } from './compose.js';
import { drawLogo, drawMark, logoDoc, logoRatio, markRatio } from './logo.js';
import { colorsOf, imageDoc, type Colors, type DrawnLayer, type Rect } from './og.js';
import { fillOf, type Picture } from './picture.js';
import { CUT, drawBar, drawCorners, drawCube, drawFade, drawGlobe, drawGrain, drawNode, drawRules, hexPill } from './scene.js';
import { assertCovered, drawLaid, lay, lineBoxes, linesText, plain, type Laid, type TextStyle } from './text.js';

// Open composition: the brand's parts as blocks a person places on the grid of a canvas (the core's compose designs).
// Each block draws inside its cells with the same parts the templates use: the headline in light Chakra Petch, notes in
// Kode Mono capitals, the hexagon key and tag, square frames with corner ticks, the dashed rules, the globe, dome, cube,
// cog node and loader, and the lockup. Charts, tables, code and the search field are not drawn anywhere by the brand:
// they are built from those parts and tokens only (brand/assets/blocks.json says how).

const A = (
	type: string,
	kind: BlockInfo['kind'],
	description: string,
	copy: BlockInfo['copy'],
	span: BlockInfo['span'],
	place: BlockInfo['place'],
	more: Partial<BlockInfo> = {},
): BlockInfo => ({ type, kind, description, copy, span, place, ...more });

export const BLOCKS: BlockInfo[] = [
	A('headline', 'text', 'The headline in light Chakra Petch; *a phrase* takes the orange.', [{ id: 'text', required: true }], { cols: 8, rows: 3 }, 'top-left', { names: ['title', 'heading'], sample: { text: 'Ship your next idea today' } }),
	A('body', 'text', 'A note in Kode Mono capitals.', [{ id: 'text', required: true }], { cols: 6, rows: 2 }, 'left', { names: ['note', 'text', 'paragraph'], sample: { text: 'One line about it' } }),
	A('badge', 'text', 'The site\'s hexagon tag with a Kode Mono capital label.', [{ id: 'text', required: true }], { cols: 3, rows: 1 }, 'top-left', { names: ['tag', 'eyebrow', 'label'], sample: { text: 'New' } }),
	A('logo', 'logo', 'The approved lockup (accent or ink), or the horse mark alone.', [], { cols: 3, rows: 1 }, 'bottom-right', { names: ['lockup', 'mark', 'wordmark'], options: [{ id: 'variant', values: ['accent', 'ink', 'mark'] }] }),
	A('picture', 'picture', 'Any picture, filling its cells inside the site\'s corner ticks; see-through pictures are placed whole.', [], { cols: 6, rows: 6 }, 'right', { names: ['image', 'photo', 'screenshot'], image: { required: true }, options: [{ id: 'shade', range: [0, 92] }] }),
	A('art', 'art', 'The brand\'s drawings: the globe, its dome, the cube cut into cells, the cog node or the loader.', [], { cols: 6, rows: 6 }, 'right', { names: ['drawing', 'globe', 'dome', 'cube', 'node', 'illustration'], options: [{ id: 'subject', values: ['globe', 'dome', 'cube', 'node', 'loader'] }, { id: 'progress', range: [0, 100] }] }),
	A('rules', 'art', 'The dashed frame: a rule across the top and the foot of its cells and one down the left.', [], { cols: 12, rows: 12 }, 'center', { names: ['frame', 'lines', 'guides'], under: true }),
	A('card', 'panel', 'A square frame with corner ticks holding a title and a note (the site\'s cards are frames of lines on the ground).', [{ id: 'title', required: true }, { id: 'text' }], { cols: 4, rows: 4 }, 'center', { names: ['panel', 'box', 'tile'], sample: { title: 'Sandboxes', text: 'Every agent gets its own' } }),
	A('stat', 'text', 'A big figure in light Chakra Petch and its label in mono capitals.', [{ id: 'value', required: true }, { id: 'label' }], { cols: 4, rows: 3 }, 'left', { names: ['figure', 'number', 'metric'], sample: { value: '42%', label: 'less setup' } }),
	A('quote', 'text', 'A quote in light Chakra Petch and who said it in mono capitals (a role at Acme, never a person).', [{ id: 'text', required: true }, { id: 'attribution' }], { cols: 8, rows: 4 }, 'left', { names: ['testimonial'], sample: { text: 'We review pull requests instead of babysitting terminals.', attribution: 'Head of engineering, Acme' } }),
	A('list', 'text', 'Points separated by |, each marked with a cog node.', [{ id: 'items', required: true }], { cols: 6, rows: 4 }, 'left', { names: ['bullets', 'points'], sample: { items: 'Runs in a sandbox | Opens a pull request' } }),
	A('button', 'key', 'The ink hexagon key with its label in the ground color (one per design).', [{ id: 'label', required: true }], { cols: 4, rows: 1 }, 'bottom-left', { names: ['cta', 'action', 'key'], sample: { label: 'Start building' } }),
	A('search', 'panel', 'The square field: a 32 percent edge, a magnifier drawn in lines and the placeholder in the quiet gray.', [{ id: 'placeholder', required: true }], { cols: 6, rows: 1 }, 'top', { names: ['field', 'input', 'search-bar'], sample: { placeholder: 'Search the docs' } }),
	A('chart', 'art', 'Bars, a line or a donut from "Label 12 | Label 8": ink lines, the largest value in the orange.', [{ id: 'data', required: true }], { cols: 6, rows: 5 }, 'right', { names: ['graph', 'bars', 'donut'], options: [{ id: 'type', values: ['bar', 'line', 'donut'] }], sample: { data: 'Mon 4 | Tue 7 | Wed 5 | Thu 9' } }),
	A('table', 'panel', 'A ruled table: cells separated by |, rows by new lines; the first row is the head in mono capitals.', [{ id: 'rows', required: true }], { cols: 8, rows: 4 }, 'center', { names: ['grid-table'], sample: { rows: 'Plan | Agents\nFree | 1\nTeam | 10' } }),
	A('code', 'panel', 'Code in Kode Mono inside a square frame.', [{ id: 'code', required: true }], { cols: 6, rows: 3 }, 'center', { names: ['snippet', 'terminal'], sample: { code: 'npx acme init' } }),
	A('divider', 'art', 'A dashed rule across its cells.', [], { cols: 12, rows: 1 }, 'center', { names: ['rule', 'separator', 'line'], under: true }),
];

type Pics = Record<string, Picture | null>;
type Paint = (ctx: Ctx, svg: boolean) => void;

const TOO_LONG = (id: string, what: string) => new Error(`The ${id} ${what} is too long for its cells: shorten it, or make the block wider or taller.`);

/** Lays words out at the largest size from `from` down to `floor` that fits the box; refuses when even the floor does not. */
function fitIn(m: Ctx, text: string, style: TextStyle, box: Rect, from: number, floor: number, id: string, what: string): Laid {
	assertCovered(plain(text), style, `${id} ${what}`);
	for (let size = Math.max(from, floor); size >= floor - 0.01; size -= Math.max(0.5, size * 0.04)) {
		const l = lay(m, text, { ...style, size }, box.w);
		if (!l.overflow && l.height <= box.h + 0.5) return l;
	}
	throw TOO_LONG(id, what);
}

/** Draws a compose design: the ground, then every block in order. Returns what was drawn, and how to paint it. */
export function composePlan(doc: Pick<DesignDoc, 'size' | 'grid' | 'blocks' | 'copy' | 'options' | 'theme' | 'seed' | 'layers'>, pics: Pics) {
	const W = doc.size.width;
	const H = doc.size.height;
	const fonts = brandFonts();
	const m = scratch(8, 8).ctx;
	const C: Colors = colorsOf(doc.theme ?? 'light');
	const sm = smallest({ size: doc.size.id, w: W, h: H });
	const u = Math.sqrt((W * H) / (1200 * 630));
	const layers: DrawnLayer[] = [];
	const paints: Paint[] = [];
	const can = { scale: [0.5, 1.6] as [number, number], hide: true };
	const text = (id: string, l: Laid, x: number, y: number, w: number, raw: string, over?: string[]) => {
		paints.push((ctx) => drawLaid(ctx, l, x, y, w));
		const ink = lineBoxes(l, x, y, w);
		const drawn = linesText(l).join(' ');
		layers.push({ id, kind: 'text', box: ink.length ? union(ink) : { x, y, w: 0, h: 0 }, ink, ...(over ? { over } : {}), text: { asked: raw, drawn: drawn === plain(raw) || drawn === plain(raw).toUpperCase() ? raw : drawn, size: l.size, color: l.style.color!, ground: [C.bg] }, can: { ...can, align: true } });
	};
	const display = (size: number, color = C.ink): TextStyle => ({ family: fonts.display, weight: 300, size, tracking: 0, leading: 1.16, color, accent: C.node, balance: true });
	const mono = (size: number, color = C.ink, extra: Partial<TextStyle> = {}): TextStyle => ({ family: fonts.mono, weight: 400, size, tracking: 0.08, leading: 1.4, color, caps: true, ...extra });
	const headFloor = sm * 1.35;
	const nodeSize = (s: number) => (s * 0.03) / u;

	for (const { block, rect } of blockRects(doc as DesignDoc)) {
		const e = doc.layers[block.id] ?? {};
		if (e.hidden) continue;
		const k = e.scale ?? 1;
		const r: Rect = k === 1 ? rect : { x: rect.x + (rect.w * (1 - k)) / 2, y: rect.y + (rect.h * (1 - k)) / 2, w: rect.w * k, h: rect.h * k };
		const c = (slot: string) => doc.copy[`${block.id}.${slot}`] ?? '';
		const o = (slot: string) => doc.options[`${block.id}.${slot}`];
		const id = block.id;
		switch (block.type) {
			case 'headline': {
				const l = fitIn(m, c('text'), display(0), r, Math.min(r.h, r.w * 0.14), headFloor, id, 'text');
				text(id, l, r.x, r.y, r.w, c('text'));
				break;
			}
			case 'body': {
				const l = fitIn(m, c('text'), mono(0, C.ink, { justify: false }), r, Math.max(sm, Math.min(r.h / 2.2, sm * 1.6)), sm, id, 'text');
				text(id, l, r.x, r.y, r.w, c('text'));
				break;
			}
			case 'badge': {
				const size = Math.max(sm, Math.min(r.h / 1.7, sm * 1.3));
				const l = lay(m, c('text'), { ...mono(size), tracking: 0.08 }, Infinity);
				assertCovered(plain(c('text')), mono(size), `${id} text`);
				if (size * 1.35 > r.h + 0.5) throw TOO_LONG(id, 'text');
				const th = Math.min(r.h, size * 1.7);
				const pad = th * 0.5 + size * 0.35;
				const tw = l.width + pad * 2;
				if (tw > r.w || th > r.h) throw TOO_LONG(id, 'text');
				const tag: Rect = { x: r.x, y: r.y + (r.h - th) / 2, w: tw, h: th };
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = C.ink;
					ctx.globalAlpha = 0.7;
					ctx.lineWidth = Math.max(1, size * 0.075);
					ctx.setLineDash([]);
					hexPill(ctx, tag.x, tag.y, tag.w, tag.h);
					ctx.stroke();
					ctx.restore();
				});
				text(id, l, tag.x + pad, tag.y + (th - l.height) / 2, l.width, c('text'));
				break;
			}
			case 'logo': {
				const variant = String(o('variant') ?? 'accent');
				const mark = variant === 'mark';
				const ratio = mark ? markRatio() : logoRatio();
				const clear = logoDoc().clear;
				const h = Math.min(r.h, r.w / ratio);
				const min = ((mark ? logoDoc().markMin : logoDoc().min) * W) / 1200;
				if (h < min - 0.5) throw new Error(`The ${id} cells are too small for the logo (it needs ${Math.ceil(min)} px of height here): make the block bigger.`);
				const box: Rect = { x: r.x + (r.w - h * ratio) / 2, y: r.y + (r.h - h) / 2, w: h * ratio, h };
				paints.push((ctx) => (mark ? drawMark(ctx, box.x, box.y, h, C.node) : drawLogo(ctx, box.x, box.y, h, variant === 'ink' ? C.ink : C.node, C.ink)));
				layers.push({ id, kind: 'logo', box, logo: { clear: clear * h, min }, can });
				break;
			}
			case 'picture': {
				const p = pics[id];
				if (!p) throw new Error(`The ${id} block needs a picture: --image ${id}=file.png.`);
				const shade = Number(o('shade') ?? 0);
				paints.push((ctx) => {
					const f = fillOf(p, r.w, r.h);
					ctx.save();
					ctx.beginPath();
					ctx.rect(r.x, r.y, r.w, r.h);
					ctx.clip();
					ctx.drawImage(p.canvas, r.x + (r.w - p.width * f) / 2, r.y + (r.h - p.height * f) / 2, p.width * f, p.height * f);
					if (shade > 0) {
						ctx.fillStyle = tokenAlpha('bg-dark', Math.min(0.92, shade / 100), 'dark');
						ctx.fillRect(r.x, r.y, r.w, r.h);
					}
					ctx.restore();
					drawCorners(ctx, r, 16 * u, Math.max(1, u), C.ink);
				});
				layers.push({ id, kind: 'picture', box: r, can });
				break;
			}
			case 'art': {
				// A block called by a subject's name draws that subject unless told otherwise.
				const subject = String(o('subject') ?? (['globe', 'dome', 'cube', 'node', 'loader'].includes(block.id.replace(/-\d+$/, '')) ? block.id.replace(/-\d+$/, '') : 'globe'));
				const s = Math.min(r.w, r.h);
				const avoid: Rect[] = [];
				if (subject === 'globe') {
					const R = s / 2;
					const cx = r.x + r.w / 2;
					const cy = r.y + r.h / 2;
					paints.push((ctx) => drawGlobe(ctx, { cx, cy, r: R / 1.035, tilt: 22, seed: doc.seed ?? 3, nodes: 4, nodeSize: nodeSize(s), ring: false, pole: false }, u, r, C.grid, C.node, C.bg, avoid));
					layers.push({ id, kind: 'art', box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 }, can });
				} else if (subject === 'dome') {
					// The dome rises from the foot of its cells and fades into the ground before it.
					const R = Math.max(r.w * 0.5, r.h * 1.1);
					const cx = r.x + r.w / 2;
					const cy = r.y + R * 1.035;
					const fade = r.h * 0.3;
					paints.push((ctx) => {
						ctx.save();
						ctx.beginPath();
						ctx.rect(r.x, r.y, r.w, r.h);
						ctx.clip();
						drawGlobe(ctx, { cx, cy, r: R, tilt: 26, seed: doc.seed ?? 3, nodes: 5, nodeSize: nodeSize(s), ring: true, pole: true, fade: () => {
							drawFade(ctx, { x: r.x, y: r.y + r.h - fade, w: r.w, h: fade }, 'bottom', C.bg);
							drawFade(ctx, { x: r.x, y: r.y, w: r.w * 0.1, h: r.h }, 'left', C.bg);
							drawFade(ctx, { x: r.x + r.w * 0.9, y: r.y, w: r.w * 0.1, h: r.h }, 'right', C.bg);
						} }, u, { x: r.x + r.w * 0.08, y: r.y, w: r.w * 0.84, h: r.h - fade * 0.5 }, C.grid, C.node, C.bg, avoid);
						ctx.restore();
					});
					layers.push({ id, kind: 'art', box: r, fades: true, can });
				} else if (subject === 'cube') {
					const size = Math.min(r.w / 2.22, r.h / 2.56);
					const cx = r.x + r.w / 2;
					const cy = r.y + r.h / 2;
					paints.push((ctx) => drawCube(ctx, { x: cx, y: cy + size, size, seed: doc.seed ?? 3, nodes: 4, nodeSize: Math.min(nodeSize(s), (size * 0.085) / u) }, u, r, C.grid, C.node, C.bg, avoid));
					layers.push({ id, kind: 'art', box: { x: cx - size * 1.11, y: cy - size * 1.28, w: size * 2.22, h: size * 2.56 }, can });
				} else if (subject === 'node') {
					const R = s * 0.45;
					paints.push((ctx) => drawNode(ctx, r.x + r.w / 2, r.y + r.h / 2, R, C.node, C.bg));
					layers.push({ id, kind: 'art', box: { x: r.x + r.w / 2 - R, y: r.y + r.h / 2 - R, w: R * 2, h: R * 2 }, can });
				} else {
					const fs = Math.max(sm * 0.6, Math.min(r.h / 2.4, r.w * 0.03));
					const by = r.y + r.h / 2;
					paints.push((ctx) => drawBar(ctx, r.x, by, r.w, Number(o('progress') ?? 58), fs, C.ink, C.node, C.bg));
					layers.push({ id, kind: 'art', box: { x: r.x, y: by - fs, w: r.w, h: fs * 2 }, can });
				}
				break;
			}
			case 'rules': {
				// The lines run in the gutter just outside the block's cells, so words in those cells keep clear of them.
				const lw = Math.max(0.6, 1.1 * u);
				const off = Math.max(lw * 2, gridOf(doc as DesignDoc).g / 2);
				const f: Rect = { x: r.x - off, y: r.y - off, w: r.w + off * 2, h: r.h + off * 2 };
				paints.push((ctx) => {
					ctx.save();
					ctx.translate(f.x, f.y);
					drawRules(ctx, u, f.w, f.h, { top: 0, left: 0, bottom: f.h }, C.grid);
					ctx.restore();
				});
				layers.push({ id, kind: 'art', box: f, ink: [{ x: f.x, y: f.y - lw / 2, w: f.w, h: lw }, { x: f.x, y: f.y + f.h - lw / 2, w: f.w, h: lw }, { x: f.x - lw / 2, y: f.y, w: lw, h: f.h }], can: { hide: true } });
				break;
			}
			case 'divider': {
				const lw = Math.max(0.6, 1.1 * u);
				const y = r.y + r.h / 2;
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = C.grid;
					ctx.globalAlpha = 0.75;
					ctx.lineWidth = lw;
					ctx.setLineDash([9 * u, 7 * u]);
					ctx.beginPath();
					ctx.moveTo(r.x, y);
					ctx.lineTo(r.x + r.w, y);
					ctx.stroke();
					ctx.restore();
				});
				layers.push({ id, kind: 'art', box: { x: r.x, y: y - lw, w: r.w, h: lw * 2 }, can: { hide: true } });
				break;
			}
			case 'card': {
				const pad = Math.max(sm, Math.min(r.w, r.h) * 0.1);
				const inner: Rect = { x: r.x + pad, y: r.y + pad, w: r.w - pad * 2, h: r.h - pad * 2 };
				if (inner.w <= 0 || inner.h <= 0) throw TOO_LONG(id, 'title');
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = tokenAlpha('ink', 0.16, C.dark ? 'dark' : 'light');
					ctx.lineWidth = Math.max(1, u);
					ctx.setLineDash([]);
					ctx.strokeRect(r.x, r.y, r.w, r.h);
					ctx.restore();
					drawCorners(ctx, r, 16 * u, Math.max(1, u), C.muted);
				});
				layers.push({ id, kind: 'panel', box: r, can });
				const note = c('text');
				const titleBox = { ...inner, h: note ? inner.h * 0.55 : inner.h };
				const t = fitIn(m, c('title'), display(0), titleBox, Math.min(titleBox.h, inner.w * 0.12), headFloor, id, 'title');
				text(`${id}-title`, t, inner.x, inner.y, inner.w, c('title'), [id]);
				if (note) {
					const nb = { ...inner, y: inner.y + t.height + sm * 0.8, h: inner.h - t.height - sm * 0.8 };
					const n = fitIn(m, note, mono(0, C.ink, { justify: false }), nb, Math.min(sm * 1.3, nb.h), sm, id, 'text');
					text(`${id}-text`, n, nb.x, nb.y, nb.w, note, [id]);
				}
				break;
			}
			case 'stat': {
				const label = c('label');
				const vb = { ...r, h: label ? r.h * 0.68 : r.h };
				const v = fitIn(m, c('value'), { ...display(0), leading: 1, balance: false }, vb, vb.h, headFloor, id, 'value');
				text(id, v, r.x, r.y, r.w, c('value'));
				if (label) {
					const lb = { ...r, y: r.y + v.height + sm * 0.5, h: r.h - v.height - sm * 0.5 };
					const l = fitIn(m, label, mono(0, C.muted, { justify: false }), lb, Math.min(sm * 1.3, lb.h), sm, id, 'label');
					text(`${id}-label`, l, lb.x, lb.y, lb.w, label);
				}
				break;
			}
			case 'quote': {
				const who = c('attribution');
				const qb = { ...r, h: who ? r.h * 0.75 : r.h };
				const raw = c('text');
				const q = fitIn(m, `“${raw.trim()}”`, display(0), qb, Math.min(qb.h, r.w * 0.09), headFloor, id, 'text');
				paints.push((ctx) => drawLaid(ctx, q, r.x, r.y, r.w));
				const ink = lineBoxes(q, r.x, r.y, r.w);
				layers.push({ id, kind: 'text', box: union(ink), ink, text: { asked: raw, drawn: raw, size: q.size, color: C.ink, ground: [C.bg] }, can: { ...can, align: true } });
				if (who) {
					const ab = { ...r, y: r.y + q.height + sm, h: r.h - q.height - sm };
					const a = fitIn(m, who, mono(0, C.muted, { justify: false }), ab, Math.min(sm * 1.2, ab.h), sm, id, 'attribution');
					text(`${id}-attribution`, a, ab.x, ab.y, ab.w, who);
				}
				break;
			}
			case 'list': {
				const items = c('items').split('|').map((x) => x.trim()).filter(Boolean);
				if (!items.length) throw new Error(`The ${id} needs points separated by |.`);
				let size = Math.min(r.h / (items.length * 1.6), r.w * 0.06);
				let laid: (Laid & { overflow: boolean })[] = [];
				for (; size >= headFloor * 0.8 - 0.01; size -= Math.max(0.5, size * 0.04)) {
					const st = { ...display(size), leading: 1.25, balance: false };
					laid = items.map((it) => lay(m, it, st, r.w - size * 1.3));
					const total = laid.reduce((a, l) => a + l.height, 0) + (items.length - 1) * size * 0.5;
					if (!laid.some((l) => l.overflow) && total <= r.h + 0.5) break;
				}
				if (size < headFloor * 0.8 - 0.01) throw TOO_LONG(id, 'items');
				for (const it of items) assertCovered(plain(it), display(size), `${id} items`);
				let y = r.y;
				const ink: Rect[] = [];
				laid.forEach((l) => {
					const top = y;
					const ny = top + (l.size * 1.25) / 2;
					paints.push((ctx) => {
						drawNode(ctx, r.x + l.size * 0.36, ny, l.size * 0.3, C.node, C.bg, Math.PI / 6);
						drawLaid(ctx, l, r.x + l.size * 1.3, top, r.w - l.size * 1.3);
					});
					ink.push(...lineBoxes(l, r.x + l.size * 1.3, top, r.w - l.size * 1.3), { x: r.x + l.size * 0.06, y: ny - l.size * 0.3, w: l.size * 0.6, h: l.size * 0.6 });
					y += l.height + l.size * 0.5;
				});
				layers.push({ id, kind: 'text', box: union(ink), ink, text: { asked: c('items'), drawn: laid.map((l) => linesText(l).join(' ')).join(' | '), size: laid[0]!.size, color: C.ink, ground: [C.bg] }, can: { ...can, align: true } });
				break;
			}
			case 'button': {
				const h = Math.min(r.h, Math.max(sm * 2.2, r.h));
				const size = Math.max(sm, Math.min(h * 0.36, sm * 1.4));
				const label = c('label');
				assertCovered(plain(label), { family: fonts.display }, `${id} label`);
				const l = lay(m, label, { family: fonts.display, weight: 400, size, leading: 1.2, color: C.bg }, Infinity);
				const kh = Math.min(r.h, size * 2.86);
				const pad = kh * 0.45 + size * 0.5;
				const kw = l.width + pad * 2;
				if (kw > r.w + 0.5) throw TOO_LONG(id, 'label');
				const key: Rect = { x: r.x, y: r.y + (r.h - kh) / 2, w: kw, h: kh };
				paints.push((ctx) => {
					ctx.save();
					ctx.fillStyle = C.ink;
					hexPill(ctx, key.x, key.y, key.w, key.h);
					ctx.fill();
					ctx.restore();
				});
				layers.push({ id, kind: 'key', box: key, can });
				paints.push((ctx) => drawLaid(ctx, l, key.x + pad, key.y + (kh - l.height) / 2, l.width));
				const ink = lineBoxes(l, key.x + pad, key.y + (kh - l.height) / 2, l.width);
				layers.push({ id: `${id}-label`, kind: 'text', box: union(ink), ink, over: [id], text: { asked: label, drawn: linesText(l).join(' ') === plain(label) ? label : linesText(l).join(' '), size, color: C.bg, ground: [C.ink] }, can: {} });
				break;
			}
			case 'search': {
				const fh = Math.min(r.h, Math.max(sm * 2.4, r.h * 0.9));
				const f: Rect = { x: r.x, y: r.y + (r.h - fh) / 2, w: r.w, h: fh };
				const size = Math.max(sm, Math.min(fh * 0.38, sm * 1.3));
				const icon = size * 0.9;
				const ph = c('placeholder');
				assertCovered(plain(ph), { family: fonts.display }, `${id} placeholder`);
				const l = lay(m, ph, { family: fonts.display, weight: 300, size, leading: 1.2, color: C.muted }, Infinity);
				const tx = f.x + fh * 0.35 + icon * 1.8;
				if (tx + l.width > f.x + f.w - fh * 0.3) throw TOO_LONG(id, 'placeholder');
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = tokenAlpha('ink', 0.32, C.dark ? 'dark' : 'light');
					ctx.lineWidth = Math.max(1, u);
					ctx.setLineDash([]);
					ctx.strokeRect(f.x, f.y, f.w, f.h);
					ctx.strokeStyle = C.muted;
					ctx.lineWidth = Math.max(1, size * 0.09);
					const cx = f.x + fh * 0.35 + icon * 0.4;
					const cy = f.y + fh / 2 - icon * 0.08;
					ctx.beginPath();
					ctx.arc(cx, cy, icon * 0.36, 0, Math.PI * 2);
					ctx.moveTo(cx + icon * 0.26, cy + icon * 0.26);
					ctx.lineTo(cx + icon * 0.55, cy + icon * 0.55);
					ctx.stroke();
					ctx.restore();
					drawLaid(ctx, l, tx, f.y + (fh - l.height) / 2, l.width);
				});
				layers.push({ id, kind: 'panel', box: f, can });
				const ink = lineBoxes(l, tx, f.y + (fh - l.height) / 2, l.width);
				layers.push({ id: `${id}-placeholder`, kind: 'text', box: union(ink), ink, over: [id], text: { asked: ph, drawn: linesText(l).join(' ') === plain(ph) ? ph : linesText(l).join(' '), size, color: C.muted, ground: [C.bg] }, can: {} });
				break;
			}
			case 'chart':
				chart(id, c('data'), String(o('type') ?? 'bar'), r);
				break;
			case 'table': {
				const rows = c('rows').split('\n').map((row) => row.split('|').map((x) => x.trim()));
				const cols = Math.max(...rows.map((x) => x.length));
				if (!rows.length || !cols) throw new Error(`The ${id} needs rows: cells separated by |, rows by new lines.`);
				let size = Math.min(r.h / (rows.length * 2.2), sm * 1.4);
				size = Math.max(size, sm);
				const rh = size * 2.2;
				if (rh * rows.length > r.h + 0.5) throw TOO_LONG(id, 'rows');
				const cw = r.w / cols;
				const lw = Math.max(1, u);
				const ink: Rect[] = [];
				const words: string[] = [];
				rows.forEach((row, i) => {
					row.forEach((cell, j) => {
						if (!cell) return;
						const st = i === 0 ? mono(size, C.muted, { justify: false }) : { ...display(size), balance: false, leading: 1.2 };
						assertCovered(plain(cell), st, `${id} rows`);
						const l = lay(m, cell, st, cw - size);
						if (l.overflow || l.lines.length > 1) throw TOO_LONG(id, 'rows');
						const x = r.x + j * cw;
						const y = r.y + i * rh + (rh - l.height) / 2;
						paints.push((ctx) => drawLaid(ctx, l, x, y, cw - size));
						ink.push(...lineBoxes(l, x, y, cw - size));
						words.push(linesText(l).join(' '));
					});
					if (i < rows.length - 1)
						paints.push((ctx) => {
							ctx.fillStyle = tokenAlpha('ink', 0.16, C.dark ? 'dark' : 'light');
							ctx.fillRect(r.x, r.y + (i + 1) * rh - lw / 2, cols * cw, lw);
						});
				});
				const asked = rows.map((x) => x.join(' ')).join(' ');
				layers.push({ id, kind: 'text', box: union(ink), ink, text: { asked: c('rows'), drawn: words.join(' ').toLowerCase() === plain(asked).toLowerCase() ? c('rows') : words.join(' '), size, color: C.ink, ground: [C.bg] }, can: {} });
				break;
			}
			case 'code': {
				const pad = Math.max(sm * 0.8, Math.min(r.w, r.h) * 0.12);
				const inner: Rect = { x: r.x + pad, y: r.y + pad, w: r.w - pad * 2, h: r.h - pad * 2 };
				const raw = c('code');
				const l = fitIn(m, raw, { family: fonts.mono, weight: 400, size: 0, tracking: 0.04, leading: 1.5, color: C.ink }, inner, Math.min(sm * 1.3, inner.h), sm, id, 'code');
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = tokenAlpha('ink', 0.32, C.dark ? 'dark' : 'light');
					ctx.lineWidth = Math.max(1, u);
					ctx.setLineDash([]);
					ctx.strokeRect(r.x, r.y, r.w, r.h);
					ctx.restore();
				});
				layers.push({ id, kind: 'panel', box: r, can });
				text(`${id}-code`, l, inner.x, inner.y, inner.w, raw, [id]);
				break;
			}
		}
	}

	/** A chart from "Label 12 | Label 8": each item drawn with its own words, the largest in the orange. */
	function chart(id: string, data: string, type: string, r: Rect) {
		const items = data.split('|').map((x) => x.trim()).filter(Boolean).map((t) => ({ t, v: Number(/(-?\d+(?:\.\d+)?)\s*%?\s*$/.exec(t)?.[1]) }));
		if (!items.length || items.some((x) => !Number.isFinite(x.v) || x.v < 0)) throw new Error(`The ${id} data is "Label 12 | Label 8": each item ends in a number, 0 or more.`);
		const max = Math.max(...items.map((x) => x.v), 1e-9);
		const top = items.findIndex((x) => x.v === max);
		const size = Math.max(sm, Math.min(sm * 1.2, r.h * 0.08));
		const style = mono(size, C.ink, { justify: false, tracking: 0.04 });
		for (const it of items) assertCovered(plain(it.t), style, `${id} data`);
		const lw = Math.max(1, 1.4 * u);
		const ink: Rect[] = [];
		const labels: { l: Laid; x: number; y: number; w: number }[] = [];
		if (type === 'donut') {
			const R = Math.min(r.h / 2, r.w * 0.28);
			const cx = r.x + R;
			const cy = r.y + r.h / 2;
			const sum = items.reduce((a, x) => a + x.v, 0) || 1;
			let a0 = -Math.PI / 2;
			const lx = r.x + R * 2 + size * 2;
			const lh = size * 1.8;
			if (lh * items.length > r.h + 0.5) throw TOO_LONG(id, 'data');
			items.forEach((it, i) => {
				const a1 = a0 + (it.v / sum) * Math.PI * 2;
				const from = a0;
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = i === top ? C.node : C.grid;
					ctx.lineWidth = R * 0.22;
					ctx.setLineDash([]);
					ctx.beginPath();
					ctx.arc(cx, cy, R * 0.86, from + 0.02, a1 - 0.02);
					ctx.stroke();
					ctx.restore();
				});
				a0 = a1;
				const l = lay(m, it.t, style, r.x + r.w - lx);
				if (l.overflow || l.lines.length > 1) throw TOO_LONG(id, 'data');
				labels.push({ l, x: lx, y: r.y + (r.h - lh * items.length) / 2 + i * lh, w: r.x + r.w - lx });
			});
			ink.push({ x: cx - R, y: cy - R, w: R * 2, h: R * 2 });
		} else {
			const labelH = size * 1.6;
			const plot: Rect = { x: r.x, y: r.y, w: r.w, h: r.h - labelH * 1.2 };
			const n = items.length;
			const step = plot.w / n;
			if (plot.h < size * 3) throw TOO_LONG(id, 'data');
			const pts = items.map((it, i) => ({ x: plot.x + step * (i + 0.5), y: plot.y + plot.h - (it.v / max) * plot.h * 0.92 }));
			if (type === 'line') {
				paints.push((ctx) => {
					ctx.save();
					ctx.strokeStyle = C.ink;
					ctx.lineWidth = lw;
					ctx.setLineDash([]);
					ctx.beginPath();
					pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
					ctx.stroke();
					ctx.restore();
					pts.forEach((p, i) => drawNode(ctx, p.x, p.y, size * 0.45, i === top ? C.node : C.ink, C.bg));
				});
			} else {
				const bw = step * 0.5;
				paints.push((ctx) => {
					items.forEach((_, i) => {
						const p = pts[i]!;
						ctx.save();
						ctx.setLineDash([]);
						if (i === top) {
							ctx.fillStyle = C.node;
							ctx.fillRect(p.x - bw / 2, p.y, bw, plot.y + plot.h - p.y);
						} else {
							ctx.strokeStyle = C.ink;
							ctx.lineWidth = lw;
							ctx.strokeRect(p.x - bw / 2, p.y, bw, plot.y + plot.h - p.y);
						}
						ctx.restore();
					});
				});
			}
			paints.push((ctx) => {
				ctx.fillStyle = C.grid;
				ctx.fillRect(plot.x, plot.y + plot.h, plot.w, lw);
			});
			ink.push({ x: plot.x, y: Math.min(...pts.map((p) => p.y)) - size * 0.5, w: plot.w, h: plot.y + plot.h - Math.min(...pts.map((p) => p.y)) + size * 0.5 });
			items.forEach((it, i) => {
				const l = lay(m, it.t, { ...style, align: 'center' }, step - size * 0.4);
				if (l.overflow || l.lines.length > 2 || l.height > labelH * 1.25) throw TOO_LONG(id, 'data');
				labels.push({ l, x: plot.x + step * i + size * 0.2, y: plot.y + plot.h + labelH * 0.25, w: step - size * 0.4 });
			});
		}
		layers.push({ id, kind: 'art', box: r, ink, can });
		const lines: Rect[] = [];
		for (const x of labels) {
			paints.push((ctx) => drawLaid(ctx, x.l, x.x, x.y, x.w));
			lines.push(...lineBoxes(x.l, x.x, x.y, x.w));
		}
		const drawn = labels.map((x) => linesText(x.l).join(' ')).join(' | ');
		layers.push({ id: `${id}-labels`, kind: 'text', box: union(lines), ink: lines, text: { asked: data, drawn: drawn.toLowerCase() === items.map((x) => plain(x.t)).join(' | ').toUpperCase().toLowerCase() ? data : drawn, size, color: C.ink, ground: [C.bg] }, can: {} });
	}

	const paint = (ctx: Ctx, svg = false) => {
		ctx.save();
		ctx.fillStyle = C.bg;
		ctx.fillRect(0, 0, W, H);
		if (!svg) drawGrain(ctx, 100, C.dark);
		for (const p of paints) p(ctx, svg);
		ctx.restore();
	};
	void CUT;
	void imageDoc;
	return { layers, paint };
}

/** A template as blocks, laid on the grid the way the template lays it out (the art block is named for its subject). */
export function recipeFor(template: string, _size: string, copy: Record<string, string>): Pick<DesignState, 'blocks' | 'grid' | 'copy' | 'theme'> | undefined {
	const t = template === 'partner-logo' ? 'partner' : template;
	if (bannerShape(_size)) return bannerRecipe(t, copy);
	if (!['globe', 'cube', 'loader', 'banner', 'horizon', 'partner', 'logo'].includes(t)) return undefined;
	const blocks: ComposeBlock[] = [];
	const out: Record<string, string> = {};
	const add = (id: string, type: string, col: number, row: number, cols: number, rows: number, words?: string) => {
		if (cols < 1 || rows < 1) return;
		blocks.push({ id, type, at: { col, row, cols, rows } });
		if (words !== undefined) out[`${id}.${type === 'badge' || type === 'headline' || type === 'body' ? 'text' : 'text'}`] = words;
	};
	const has = (k: string) => !!copy[k]?.trim();
	const center = ['horizon', 'partner', 'logo'].includes(t);
	const [col, cols] = t === 'banner' ? [6, 6] : center ? [1, 10] : [0, 7];
	let row = t === 'banner' ? 1 : 0;
	if (t === 'partner' || t === 'logo') {
		add('logo', 'logo', 3, 0, 6, t === 'logo' ? 3 : 1);
		row = t === 'logo' ? 3 : 1;
	}
	if (has('partner-name')) add('partner', 'body', col, row++, cols, 1, copy['partner-name']);
	if (has('badge')) add('badge', 'badge', col, row++, cols, 1, copy.badge);
	if (has('headline')) {
		add('headline', 'headline', col, row, cols, 3, copy.headline);
		row += 3;
	}
	if (has('body')) {
		add('body', 'body', col, row, cols, 2, copy.body);
		row += 2;
	}
	if (has('note2')) {
		add('note2', 'body', col, row, cols, 2, copy.note2);
		row += 2;
	}
	// The foot row: the lockup at the right, the address or a number at the left, a line or the number in the middle.
	const foot = 10;
	if (t === 'loader') {
		if (has('loader-label')) add('label', 'body', 0, Math.max(row, 7), 6, 1, copy['loader-label']);
		add('loader', 'art', 0, Math.max(row, 7) + 1, 12, foot - Math.max(row, 7) - 1);
	} else if (t === 'cube') add('cube', 'art', 7, 0, 5, foot);
	else if (t === 'banner') add('globe', 'art', 0, 0, 5, 12);
	else add('dome', 'art', 0, Math.max(row, 6), 12, foot - Math.max(row, 6));
	if (!center && t !== 'banner') {
		add('rules', 'rules', 0, 0, 12, foot);
		add('logo', 'logo', 10, foot, 2, 2);
	}
	if (has('foot-left')) add('foot-left', 'body', 0, foot, 4, 2, copy['foot-left']);
	if (has('foot-right')) add('foot-right', 'body', 8, foot, 4, 2, copy['foot-right']);
	if (has('number')) add('number', 'body', center ? 5 : t === 'banner' ? 10 : 0, foot, 2, 2, copy.number);
	// The frame goes underneath everything.
	blocks.sort((a, b) => Number(b.type === 'rules') - Number(a.type === 'rules'));
	return { blocks, grid: { cols: 12, rows: 12 }, copy: out };
}

const bannerShape = (size: string) => {
	const s = imageDoc().sizes[size];
	return !!s && s.w / s.h >= 2.3;
};

/** On a banner: six rows, the words in a column clear of a profile picture at the lower left, the drawing at the right. */
function bannerRecipe(t: string, copy: Record<string, string>): Pick<DesignState, 'blocks' | 'grid' | 'copy' | 'theme'> | undefined {
	if (!['globe', 'cube', 'loader', 'banner', 'horizon', 'partner', 'logo'].includes(t)) return undefined;
	const blocks: ComposeBlock[] = [];
	const out: Record<string, string> = {};
	const add = (id: string, type: string, col: number, row: number, cols: number, rows: number, words?: string) => {
		blocks.push({ id, type, at: { col, row, cols, rows } });
		if (words !== undefined) out[`${id}.text`] = words;
	};
	const has = (k: string) => !!copy[k]?.trim();
	const col = 4;
	const cols = 4;
	let row = 0;
	if (t === 'partner' || t === 'logo') add('logo', 'logo', col, row++, cols, 1);
	if (has('partner-name')) add('partner', 'body', col, row++, cols, 1, copy['partner-name']);
	if (has('badge')) add('badge', 'badge', col, row++, cols, 1, copy.badge);
	if (has('headline')) {
		add('headline', 'headline', col, row, cols, 2, copy.headline);
		row += 2;
	}
	for (const [id, k] of [['body', 'body'], ['note2', 'note2'], ['label', 'loader-label']] as const)
		if (has(k)) {
			add(id, 'body', col, row, cols, 2, copy[k]);
			row += 2;
		}
	const foot = Math.max(7, row);
	const subject = t === 'cube' ? 'cube' : t === 'loader' ? 'loader' : t === 'banner' ? 'globe' : 'dome';
	add(subject, 'art', 8, 0, 4, foot - 1);
	if (t !== 'partner' && t !== 'logo') add('logo', 'logo', 10, foot, 2, 1);
	const words = [copy['foot-left'], copy['foot-right'], copy.number].filter((x) => x?.trim());
	words.forEach((w, i) => add(i === 0 ? 'foot' : `foot-${i + 1}`, 'body', col + i * 2, foot, 2, 1, w));
	return { blocks, grid: { cols: 12, rows: foot + 1 }, copy: out };
}
