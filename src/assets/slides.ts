import type { ComposeBlock, DesignDoc } from '../design/types.js';
import { composePlan } from './blocks.js';
import { surface, toLossy, toPng, toRgb, toSvg } from './canvas.js';
import type { Format } from './image.js';
import { imagesToPdf, type PdfPage } from './pdf.js';
import type { Picture } from './picture.js';

// More slide types, laid out with the compose blocks at 1920 by 1080: an agenda, a timeline, a team (roles, no photos),
// a chart, a comparison table, an image grid and questions. Only the slide's own words are drawn.

export type ComposedSlide = 'agenda' | 'timeline' | 'team' | 'chart' | 'comparison' | 'image-grid' | 'qa';
export const COMPOSED: Record<ComposedSlide, { description: string; slots: string[]; required: string[]; sample: Record<string, string> }> = {
	agenda: { description: 'The title and up to seven points, each marked with a cog node.', slots: ['title', 'items'], required: ['title', 'items'], sample: { title: 'Today', items: 'Where agents stand | What we shipped | What comes next' } },
	timeline: { description: 'Up to five moments in a row: "2026 Launch | 2027 Teams", the first word as the figure.', slots: ['title', 'items'], required: ['items'], sample: { title: 'How we got here', items: '2024 Founded | 2025 Beta | 2026 Launch' } },
	team: { description: 'Up to six roles in frames (no photos, no names unless they are yours): "Role: a line".', slots: ['title', 'items'], required: ['items'], sample: { title: 'The team', items: 'Platform: runs the sandboxes | Product: shapes the workstation | Design: draws it' } },
	chart: { description: 'A chart from "Label 12 | Label 8" (bar, line or donut) under the title.', slots: ['title', 'data', 'kind'], required: ['data'], sample: { title: 'Pull requests a day', data: 'Mon 4 | Tue 7 | Wed 5 | Thu 9 | Fri 12', kind: 'bar' } },
	comparison: { description: 'A ruled table: cells separated by |, rows as a list (or new lines).', slots: ['title', 'rows'], required: ['rows'], sample: { title: 'Before and after', rows: 'Task | Before | Now\nReview | Days | Hours\nSetup | A week | Minutes' } },
	'image-grid': { description: 'Up to four of your pictures in a grid under the title ("images": [paths]).', slots: ['title'], required: [], sample: { title: 'Agents at work' } },
	qa: { description: 'The closing questions slide: the title, a line and the dome.', slots: ['title', 'body'], required: ['title'], sample: { title: 'Questions', body: 'hello@acme.example' } },
};
export const composedTypes = () => Object.keys(COMPOSED) as ComposedSlide[];

/** A composed slide as a compose design. */
export function composedSlide(type: ComposedSlide, slots: Record<string, string>, theme: string, seed = 3, images = 0): DesignDoc {
	const blocks: ComposeBlock[] = [];
	const copy: Record<string, string> = {};
	const options: Record<string, string> = {};
	const add = (id: string, t: string, col: number, row: number, cols: number, rows: number, words: Record<string, string | undefined> = {}) => {
		blocks.push({ id, type: t, at: { col, row, cols, rows } });
		for (const [k, v] of Object.entries(words)) if (v?.trim()) copy[`${id}.${k}`] = v;
	};
	const items = (slots.items ?? '').split('|').map((x) => x.trim()).filter(Boolean);
	const title = slots.title?.trim();
	const top = title ? 3 : 0;
	if (type !== 'qa' && type !== 'image-grid') add('rules', 'rules', 0, 0, 12, 10);
	if (title && type !== 'qa') add('headline', 'headline', 0, 0, 9, 2, { text: title });
	switch (type) {
		case 'agenda':
			if (items.length > 7) throw new Error(`An agenda holds up to 7 points; it was given ${items.length}.`);
			add('list', 'list', 0, top, 9, 10 - top, { items: slots.items });
			break;
		case 'timeline': {
			if (!items.length || items.length > 5) throw new Error(`A timeline holds 1 to 5 moments; it was given ${items.length}.`);
			const w = Math.floor(12 / items.length);
			add('line', 'divider', 0, top + 1, 12, 1);
			items.forEach((it, i) => {
				const [value, ...rest] = it.split(/\s+/);
				add(`moment-${i + 1}`, 'stat', i * w, top + 2, w, 4, { value, label: rest.join(' ') });
			});
			break;
		}
		case 'team': {
			if (!items.length || items.length > 6) throw new Error(`A team slide holds 1 to 6 roles; it was given ${items.length}.`);
			const per = items.length > 3 ? 3 : items.length;
			const w = Math.floor(12 / per);
			const h = items.length > 3 ? 3 : 6;
			items.forEach((it, i) => {
				const [role, ...line] = it.split(':');
				add(`role-${i + 1}`, 'card', (i % per) * w, top + Math.floor(i / per) * h, w, h, { title: role!.trim(), text: line.join(':').trim() });
			});
			break;
		}
		case 'chart':
			add('chart', 'chart', 0, top, 9, 10 - top, { data: slots.data });
			if (slots.kind) options['chart.type'] = slots.kind;
			break;
		case 'comparison':
			add('table', 'table', 0, top, 10, 10 - top, { rows: slots.rows });
			break;
		case 'image-grid': {
			if (!images || images > 4) throw new Error(`An image grid holds 1 to 4 pictures ("images": [...]); it was given ${images}.`);
			const per = images > 2 ? 2 : images;
			const rows = images > 2 ? 2 : 1;
			const w = Math.floor(12 / per);
			const h = Math.floor((10 - top) / rows);
			for (let i = 0; i < images; i++) add(`picture-${i + 1}`, 'picture', (i % per) * w, top + Math.floor(i / per) * h, w, h);
			break;
		}
		case 'qa':
			add('headline', 'headline', 0, 1, 10, 3, { text: title });
			if (slots.body) add('body', 'body', 0, 4, 8, 1, { text: slots.body });
			add('dome', 'art', 0, 6, 12, 5);
			break;
	}
	if (type !== 'qa') add('logo', 'logo', 10, 10, 2, 2);
	else add('logo', 'logo', 10, 11, 2, 1);
	return { version: 1, brand: '', kind: 'slide', template: 'compose', size: { id: 'slide', width: 1920, height: 1080 }, theme, copy, images: {}, seed, options, layers: {}, blocks, grid: { cols: 12, rows: 12 }, history: [], future: [] } as DesignDoc;
}

/** Draws a composed slide in each format, with the PDF page's pixels. */
export function drawComposed(doc: DesignDoc, pictures: Picture[], formats: Format[], scale = 1) {
	const pics = Object.fromEntries(pictures.map((p, i) => [`picture-${i + 1}`, p]));
	const plan = composePlan(doc, pics);
	const files: Partial<Record<Format, Buffer>> = {};
	let page: PdfPage | undefined;
	{
		const s = surface(1920, 1080, { scale });
		plan.paint(s.ctx);
		for (const f of formats) {
			if (f === 'png') files.png = toPng(s, { opaque: true });
			else if (f === 'jpg' || f === 'webp') files[f] = toLossy(s, f);
		}
		page = toRgb(s);
	}
	if (formats.includes('svg')) {
		const s = surface(1920, 1080, { svg: true });
		plan.paint(s.ctx, true);
		files.svg = Buffer.from(toSvg(s));
	}
	void imagesToPdf;
	return { files, layers: plan.layers, page, width: 1920 * scale, height: 1080 * scale };
}
