import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import type { Command } from 'commander';
import { surface, toRgb } from '../assets/canvas.js';
import { compose, type Pictures } from '../assets/compose.js';
import { deckCatalog, slideDesign, slideTypes, type Slide } from '../assets/deck.js';
import { drawFormats, type Format } from '../assets/image.js';
import { display, num, pick, write, type OutFile } from '../assets/io.js';
import type { Design } from '../assets/og.js';
import { imagesToPdf, type PdfPage } from '../assets/pdf.js';
import { readPicture } from '../assets/picture.js';
import { checkPlain } from '../design/plain.js';
import { adapter } from '../design/adapter.js';
import { checkDesign, checkText, composeInfo, errorsOf } from '../design/index.js';
import { COMPOSED, composedSlide, composedTypes, drawComposed, type ComposedSlide } from '../assets/slides.js';
import { cli } from '../lib/brand.js';
import { emit } from '../lib/output.js';
import { formatsFrom } from './image.js';

// `deck`: slides at 1920 by 1080 from a JSON file or flags, a PNG per slide and one PDF.

type Opts = Record<string, string | boolean | undefined> & { json?: boolean };
const SLOT_FLAGS = ['title', 'headline', 'body', 'note2', 'badge', 'number', 'items', 'stat', 'quote', 'attribution', 'url', 'tagline', 'foot-left', 'foot-right'];
const camel = (s: string) => s.replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());

export function deckCommand(program: Command) {
	program
		.command('deck [slide]')
		.description('Slides at 1920 by 1080 (cover, section, statement, bullets, stat, quote, image, end, agenda, timeline, team, chart, comparison, image-grid, qa): PNG per slide and one PDF')
		.option('-i, --input <file>', 'deck.json: { "slides": [ { "type": "cover", "title": "..." }, ... ] }')
		.option('--slide <type>', 'one slide of this type, from flags')
		.option('--theme <name>', 'light, night or black (default: the type\'s)')
		.option('--seed <n>', 'which globe or cube the slide draws')
		.option('--headline <text>', 'the title (cover, section, statement, bullets, stat, image; the quote on quote)')
		.option('--title <text>', 'the same as --headline')
		.option('--badge <text>', 'a short tag over the title')
		.option('--foot-left <text>', 'statement: the foot line\'s left side')
		.option('--foot-right <text>', 'statement: the foot line\'s right side')
		.option('--sample', 'fill the slots you leave out with sample copy')
		.option('--body <text>', 'cover, section, statement, stat and image: the note')
		.option('--note2 <text>', 'cover: the second note')
		.option('--number <text>', 'section: the section number')
		.option('--items <text>', 'bullets: up to six points separated by |')
		.option('--stat <text>', 'stat: the big figure')
		.option('--quote <text>', 'quote: the quote')
		.option('--attribution <text>', 'quote: who said it (a role and a company)')
		.option('--url <text>', 'end: the address')
		.option('--tagline <text>', 'end: the line beside the address')
		.option('--image <file>', 'image: any picture, in the drawing\'s place')
		.option('-f, --format <format>', 'both (PNG and PDF, the default), or a list of png, pdf, svg, jpg, webp', 'both')
		.option('--scale <n>', 'raster pixel multiple, 1 to 4', '1')
		.option('-o, --out <dir>', 'output directory (default deck/)')
		.option('--list', 'slide types with their slots')
		.option('--json', 'JSON output')
		.action(async (slide: string | undefined, _o, cmd: Command) => runDeck(slide, cmd.optsWithGlobals() as Opts))
		.addHelpText('after', () => [
			'',
			'Examples:',
			`  ${cli()} deck --input deck.json --out deck`,
			`  ${cli()} deck cover --title "A workstation for your army of coding agents."`,
			`  ${cli()} deck bullets --items "Runs in a sandbox | Opens a pull request | Asks before a sensitive action"`,
			`  ${cli()} deck --list`,
			'',
			'deck.json slides take their type\'s slots by name, "theme", "seed", and "image" (a path relative to the file).',
		].join('\n'));
}

async function picture(base: string, value: unknown) {
	if (typeof value !== 'string' || !value.trim() || value === 'none') return null;
	return readPicture(base, value);
}

/** A slide's pixels for its PDF page. */
function pageOf(d: Design, pictures: Pictures): PdfPage {
	const plan = compose(d, pictures);
	const s = surface(plan.frame.w, plan.frame.h);
	plan.paint(s.ctx);
	return toRgb(s);
}

/** A slide of one of the composed types: its words checked against what it takes, drawn with the blocks, checked. */
async function composed(id: ComposedSlide, s: Slide, base: string, formats: Format[], scale: number, sample: boolean) {
	const def = COMPOSED[id];
	const slots: Record<string, string> = {};
	for (const [k, v] of Object.entries(s)) {
		if (['type', 'theme', 'seed', 'sample', 'images'].includes(k)) continue;
		const key = k === 'headline' ? 'title' : k;
		if (!def.slots.includes(key)) throw new Error(`A ${id} slide does not take "${k}". It takes ${def.slots.map((x) => `"${x}"`).join(', ')}${id === 'image-grid' ? ' and "images"' : ''}.`);
		slots[key] = Array.isArray(v) ? (key === 'rows' ? v.join('\n') : v.join(' | ')) : String(v);
	}
	if (sample) for (const [k, v] of Object.entries(def.sample)) slots[k] ??= v;
	for (const r of def.required) if (!slots[r]?.trim()) throw new Error(`A ${id} slide needs "${r}". Sample words fill it in with --sample.`);
	const paths = Array.isArray(s.images) ? (s.images as string[]) : [];
	const pictures = await Promise.all(paths.map((p) => readPicture(base, p, 1600)));
	const doc = { ...composedSlide(id, slots, typeof s.theme === 'string' ? s.theme : 'light', typeof s.seed === 'number' ? s.seed : 3, pictures.length), brand: adapter.brand };
	const r = drawComposed(doc, pictures, formats.filter((f) => f !== 'pdf'), scale);
	const findings = errorsOf(checkDesign({ doc, info: composeInfo(adapter, doc), layers: r.layers, adapter, png: r.files.png }));
	if (findings.length) throw new Error(`it breaks a rule, so nothing was written.\n${checkText(findings)}`);
	return { id, r, page: formats.includes('pdf') ? r.page : undefined };
}

/** A slide's copy, as it was passed. */
const copyOf = (d: Design) => Object.fromEntries(Object.entries(d.copy).filter(([, v]) => v.trim()));

async function runDeck(positional: string | undefined, o: Opts) {
	const cwd = process.cwd();
	if (o.list) {
		const cat = deckCatalog();
		emit(o, cat, () => [...cat.slides.map((s) => `${s.id.padEnd(10)} ${s.description} Slots: ${s.slots.map((x) => (s.required.includes(x) ? `${x} (needed)` : x)).join(', ')}. Theme: ${s.theme}.`), ...composedTypes().map((t) => `${t.padEnd(10)} ${COMPOSED[t].description} Slots: ${COMPOSED[t].slots.map((x) => (COMPOSED[t].required.includes(x) ? `${x} (needed)` : x)).join(', ')}.`)].join('\n'));
		return;
	}
	const formats = String(o.format) === 'both' ? (['png', 'pdf'] as Format[]) : formatsFrom(o.format, ['png', 'pdf']);
	const scale = num('scale', o.scale, 1, 4) ?? 1;
	const type = positional ?? (typeof o.slide === 'string' ? o.slide : undefined);
	if (type && o.input) throw new Error('Pass --input or one slide type, not both.');
	let slides: Slide[];
	let base = cwd;
	if (typeof o.input === 'string') {
		const path = isAbsolute(o.input) ? o.input : resolve(cwd, o.input);
		let parsed: { slides?: unknown };
		try {
			parsed = JSON.parse(readFileSync(path, 'utf8'));
		} catch (err) {
			throw new Error(`Could not read ${o.input} as JSON (${(err as Error).message}).`);
		}
		if (!Array.isArray(parsed.slides) || !parsed.slides.length) throw new Error(`${o.input} needs a "slides" list.`);
		slides = parsed.slides as Slide[];
		base = dirname(path);
		for (const flag of [...SLOT_FLAGS, 'image', 'theme', 'seed']) if (o[camel(flag)] !== undefined) throw new Error(`--${flag} goes with one slide; with --input, put it in the file.`);
	} else {
		if (!type) throw new Error(`Pass --input deck.json or a slide type: ${cli()} deck cover (one of ${slideTypes().join(', ')}).`);
		const one: Slide = { type };
		for (const k of SLOT_FLAGS) if (typeof o[camel(k)] === 'string') one[k] = (o[camel(k)] as string).replace(/\\n/g, '\n');
		if (o.sample === true) one.sample = true;
		if (typeof o.theme === 'string') one.theme = o.theme;
		if (typeof o.seed === 'string') one.seed = num('seed', o.seed, 1, 1_000_000_000, { integer: true });
		if (typeof o.image === 'string') one.image = o.image;
		slides = [one];
	}
	const dir = resolve(cwd, typeof o.out === 'string' ? o.out : 'deck');
	const files: OutFile[] = [];
	const pages: PdfPage[] = [];
	// Every slide is laid out before anything is written, so a failure leaves nothing half done.
	const drawn = [];
	for (const [i, s] of slides.entries()) {
		if (!s || typeof s.type !== 'string') throw new Error(`Slide ${i + 1} needs a "type" (${slideTypes().join(', ')}).`);
		const id = pick('slide type', s.type, [...slideTypes(), ...composedTypes()]);
		if (s.image && id !== 'image') throw new Error(`Slide ${i + 1} (${id}): "image" goes with the image slide.`);
		if ((composedTypes() as string[]).includes(id)) {
			try {
				drawn.push(await composed(id as ComposedSlide, s, base, formats, scale, o.sample === true || s.sample === true));
			} catch (err) {
				throw new Error(`Slide ${i + 1} (${id}): ${(err as Error).message}`);
			}
			continue;
		}
		try {
			const design = slideDesign({ ...s, seed: num('seed', s.seed, 1, 1_000_000_000, { integer: true }), sample: o.sample === true || s.sample === true, type: id });
			const pictures = { picture: await picture(base, s.image) };
			const r = drawFormats(design, pictures, formats.filter((f) => f !== 'pdf'), scale);
			checkPlain(`slide-${id}`, design, r.layers, copyOf(design), r.files.png);
			drawn.push({ id, r, page: formats.includes('pdf') ? pageOf(design, pictures) : undefined });
		} catch (err) {
			throw new Error(`Slide ${i + 1} (${id}): ${(err as Error).message}`);
		}
	}
	for (const [i, { id, r, page }] of drawn.entries()) {
		const name = join(dir, `slide-${String(i + 1).padStart(2, '0')}-${id}`);
		for (const [format, data] of Object.entries(r.files)) {
			write(`${name}.${format}`, data!);
			files.push({ path: display(cwd, `${name}.${format}`), format, slide: id, width: format === 'svg' ? r.width / scale : r.width, height: format === 'svg' ? r.height / scale : r.height });
		}
		if (page) pages.push(page);
	}
	if (pages.length) {
		const pdf = join(dir, 'deck.pdf');
		// 16:9 pages, 13.33 by 7.5 in.
		write(pdf, imagesToPdf(pages, 960));
		files.push({ path: display(cwd, pdf), format: 'pdf', pages: pages.length, width: 1920, height: 1080 });
	}
	emit(o, { files }, () => files.map((f) => `${f.path}  ${f.format === 'pdf' ? `${f.pages} page${f.pages === 1 ? '' : 's'}` : `${f.width}x${f.height}`}`).join('\n'));
}
