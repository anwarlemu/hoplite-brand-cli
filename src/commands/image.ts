import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Command } from 'commander';
import { COPY, copyKey, designOf, drawFormats, FORMATS, imageCatalog, pictureAt, sizesOf, sizeId, type Format, type Settings } from '../assets/image.js';
import { display, num, pick, write, type OutFile } from '../assets/io.js';
import { frameOf, imageDoc, TEMPLATES, type Design, type Template } from '../assets/og.js';
import { readPicture } from '../assets/picture.js';
import { checkPlain } from '../design/plain.js';
import { cli } from '../lib/brand.js';
import { color, emit } from '../lib/output.js';

// `image`: share images and social posts (the brand social tool's templates, sizes and themes) as PNG, SVG, JPEG, WebP
// and PDF, one at a time, at several sizes, or as a numbered carousel.

type Opts = Record<string, string | boolean | undefined> & { json?: boolean };

export function imageCommand(program: Command) {
	const c = program
		.command('image [template]')
		.description('Share images and social posts (globe, cube, horizon, banner, loader, logo, partner) as PNG, SVG, JPEG, WebP and PDF; carousels; only the copy you pass is drawn')
		.option('-t, --template <name>', 'globe, cube, horizon, banner, loader, logo or partner')
		.option('-s, --size <size>', 'og, square, portrait, story, landscape, x-banner, linkedin, linkedin-banner, linkedin-page, youtube, youtube-thumbnail, email, avatar, ... (--list), custom, several (og,story), social (the social set) or all')
		.option('--width <px>', 'custom size width, 160 to 4000')
		.option('--height <px>', 'custom size height, 160 to 4000')
		.option('--theme <name>', 'light (default), night or black')
		.option('--lockup <name>', 'accent (the horse in orange, default) or ink (one color)')
		.option('--headline <text>', 'the headline; *a phrase* sets it in the orange')
		.option('--body <text>', 'the note under the headline (also --note)')
		.option('--note <text>', 'the same as --body')
		.option('--note2 <text>', 'globe, cube: the second note')
		.option('--badge <text>', 'a short tag over the headline')
		.option('--number <text>', 'a number at the foot (2/5 on a carousel)')
		.option('--foot-left <text>', 'horizon, logo, partner: the foot line\'s left side (default: the brand\'s address; "" for none)')
		.option('--foot-right <text>', 'horizon, logo, partner: the foot line\'s right side')
		.option('--partner-name <text>', 'partner: the partner\'s name')
		.option('--partner <file>', 'partner: the partner\'s logo file instead of the name')
		.option('--progress <n>', 'loader: how far along, 0 to 100 (drawn as a percentage when passed)')
		.option('--loader-label <text>', 'loader: the label over the bar')
		.option('--sample', 'fill the slots you leave out with sample copy')
		.option('-i, --image <file>', 'any picture, drawn in the drawing\'s place inside corner ticks')
		.option('--shade <percent>', 'darken the picture, 0 to 92')
		.option('--seed <n>', 'which globe or cube is drawn (1 to 1000000000; default 3)')
		.option('--text-x <share>', 'headline anchor across, a share of the width')
		.option('--text-y <share>', 'headline top, a share of the height')
		.option('--text-size <px>', 'headline size in units (a pixel of the 1200 by 630 preview)')
		.option('--text-width <share>', 'wrap width, a share of the width')
		.option('--input <file>', 'a JSON file of these settings ({ "headline": "...", "body": "..." })')
		.option('--carousel <file>', 'several numbered images from one JSON file: { "template", "size", "theme", "slides": [ { "headline": "..." }, ... ] }')
		.option('-f, --format <list>', 'png, svg, jpg, webp, pdf, or a list (png,svg); default png,svg, or the format an --out file name ends in')
		.option('--scale <n>', 'raster pixel multiple, 1 to 4', '1')
		.option('-o, --out <path>', 'a directory (default assets/), or one file')
		.option('--all', 'every template at every size of the social set (with --sample, or copy every template takes)')
		.option('--list', 'templates, sizes, themes and lockups')
		.option('--json', 'JSON output')
		.action(async (template: string | undefined, _o, cmd: Command) => runImage(template, cmd.optsWithGlobals() as Opts));
	c.addHelpText('after', () => imageHelp());
}

export function imageHelp(): string {
	const b = cli();
	return [
		'',
		'Examples:',
		`  ${b} image globe --headline "Everything a swarm of agents *needs*."`,
		`  ${b} image cube --size portrait --theme night --headline "..." --body "..." --note2 "..."`,
		`  ${b} image horizon --headline "..." --size og,square,story --out posts`,
		`  ${b} image partner --partner-name "Acme" --headline "..." --size square`,
		`  ${b} image globe --headline "..." --image photo.jpg --shade 40`,
		`  ${b} image logo --size avatar                        (a profile picture: the mark alone)`,
		`  ${b} image --carousel launch.json --out carousel     (square or portrait images, numbered)`,
		'',
		'Only the copy you pass is drawn; --sample fills in the rest. Copy that does not fit is an error, never cut.',
		`To change a picture after seeing it, work on a design: ${b} design new globe --headline "..."`,
	].join('\n');
}

const NUMBERS: [string, number, number][] = [['progress', 0, 100], ['shade', 0, 92], ['seed', 1, 1_000_000_000], ['textX', -1, 2], ['textY', -1, 2], ['textSize', 4, 600], ['textWidth', 0.05, 1]];
const COPY_FLAGS = ['headline', 'body', 'note', 'note2', 'badge', 'number', 'footLeft', 'footRight', 'partnerName', 'loaderLabel', 'title', 'subtitle'];
const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const camel = (s: string) => s.replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());

/** The design settings a set of flags (or an --input file) asks for. */
export function settingsFrom(o: Record<string, unknown>): Settings {
	const set: Settings = {};
	for (const flag of COPY_FLAGS) {
		if (typeof o[flag] !== 'string') continue;
		const key = copyKey(flag);
		const v = (o[flag] as string).replace(/\\n/g, '\n');
		if (set[key] !== undefined && set[key] !== v) throw new Error(`--${kebab(flag)} and --${key} are the same thing; pass one.`);
		set[key] = v;
	}
	for (const k of ['theme', 'lockup']) if (typeof o[k] === 'string') set[k] = o[k];
	for (const [flag, min, max] of NUMBERS) {
		const v = num(kebab(flag), o[flag], min, max, { integer: flag === 'seed' });
		if (v !== undefined) set[flag] = v;
	}
	if (o.sample === true) set.sample = true;
	return set;
}

const INPUT_KEYS = new Set([...COPY_FLAGS, ...COPY, ...NUMBERS.map(([f]) => f), 'theme', 'lockup', 'sample', 'template', 'size', 'width', 'height', 'image', 'partner']);

export function readJson(path: string, name: string): Record<string, unknown> {
	let doc: unknown;
	try {
		doc = JSON.parse(readFileSync(path, 'utf8'));
	} catch (err) {
		throw new Error(`Could not read ${name} as JSON (${(err as Error).message}).`);
	}
	if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error(`${name} holds no JSON object.`);
	return doc as Record<string, unknown>;
}

/** Settings from a JSON object, its keys checked. */
function inputOf(doc: Record<string, unknown>, name: string, extra: string[] = []): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(doc)) {
		if (!INPUT_KEYS.has(k) && !extra.includes(k)) throw new Error(`${name}: unknown setting "${k}". Use ${[...INPUT_KEYS, ...extra].join(', ')}.`);
		out[camel(k)] = v;
	}
	return out;
}

/** `png,svg`, `both`, or one format. */
export function formatsFrom(value: unknown, fallback: Format[], allowed: Format[] = FORMATS): Format[] {
	if (value === undefined) return fallback;
	const out = String(value).split(',').map((f) => f.trim().toLowerCase()).filter(Boolean).flatMap((f) => (f === 'both' ? (['png', 'svg'] as Format[]) : f === 'all' ? allowed : f === 'jpeg' ? (['jpg'] as Format[]) : [pick('format', f, allowed)]));
	if (!out.length) throw new Error(`--format takes ${allowed.join(', ')}.`);
	return [...new Set(out)];
}

const EXT = /\.(png|svg|jpe?g|webp|pdf)$/i;
export const extOf = (path: string | undefined): Format | undefined => {
	const e = path && EXT.exec(path)?.[1]?.toLowerCase();
	return e === 'jpeg' ? 'jpg' : (e as Format | undefined);
};

/** A warning for a picture over its platform's upload limit. */
export function overLimit(size: string, bytes: number): string | undefined {
	const s = imageDoc().sizes[size];
	const amount = (n: number) => (n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
	return s && bytes > s.maxBytes ? `${amount(bytes)} is over the usual ${amount(s.maxBytes)} limit for ${s.label}; use --format jpg or webp, or a smaller --scale.` : undefined;
}

async function runImage(positional: string | undefined, o: Opts) {
	const cwd = process.cwd();
	if (o.list) {
		const cat = imageCatalog();
		emit(o, cat, () => [
			...cat.templates.map((t) => `${t.id.padEnd(9)} ${t.name}. ${t.description} Text: ${t.slots.map((s) => `--${s}${t.required.includes(s) ? ' (needed)' : ''}`).join(', ')}. Picture: ${t.picture}.`),
			'',
			`Sizes: ${cat.sizes.filter((s) => s.width).map((s) => `${s.id} ${s.width}x${s.height}`).join(', ')}, custom`,
			`Social set (--size social): ${cat.social.join(', ')}`,
			`Themes: ${cat.themes.map((t) => t.id).join(', ')}. Lockups: ${cat.lockups.join(', ')}. Formats: ${cat.formats.join(', ')}.`,
			`The other names copy answers to: ${Object.entries(cat.copyAliases).filter(([k]) => !/[A-Z]/.test(k)).map(([k, v]) => `--${k} is --${v}`).join(', ')}.`,
		].join('\n'));
		return;
	}
	const out = typeof o.out === 'string' ? o.out : undefined;
	const outFormat = extOf(out);
	const formats = formatsFrom(o.format, outFormat ? [outFormat] : ['png', 'svg']);
	const scale = num('scale', o.scale, 1, 4) ?? 1;
	if (typeof o.carousel === 'string') return runCarousel(positional, o, o.carousel, formats, scale, out, cwd);
	const file = typeof o.input === 'string' ? inputOf(readJson(resolve(cwd, o.input), o.input), o.input) : {};
	const merged: Record<string, unknown> = { ...file, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) };
	if (positional && o.template && positional.toLowerCase() !== String(o.template).toLowerCase()) throw new Error(`Pass the template once (got ${positional} and --template ${o.template}).`);
	const named = positional ?? (merged.template as string | undefined);
	const width = num('width', merged.width, 160, 4000, { integer: true });
	const height = num('height', merged.height, 160, 4000, { integer: true });
	const set = settingsFrom(merged);
	const sizeArg = typeof merged.size === 'string' ? merged.size : width && height ? 'custom' : undefined;
	const sizesFor = (t: string, s: string | undefined): (string | undefined)[] => {
		if (!s) return [undefined];
		const id = TEMPLATES.find((x) => x === t.toLowerCase()) as Template | undefined;
		const list = s.split(',').map((x) => x.trim()).filter(Boolean).flatMap((x) => (x.toLowerCase() === 'all' ? sizesOf(id ?? 'logo').filter((z) => id !== 'logo' || z !== 'avatar') : x.toLowerCase() === 'social' ? imageDoc().social : [x === 'custom' ? x : sizeId(x)]));
		return [...new Set(list)];
	};
	const jobs: { template: string; size?: string }[] = [];
	if (o.all) {
		if (named) throw new Error('Pass a template or --all, not both.');
		for (const t of TEMPLATES) for (const size of sizesFor(t, sizeArg ?? 'social')) jobs.push({ template: t, size });
	} else {
		if (!named) throw new Error(`Name a template: ${cli()} image globe (one of ${TEMPLATES.join(', ')}; --list shows them).`);
		for (const size of sizesFor(named, sizeArg)) jobs.push({ template: named, size });
	}
	const single = out && outFormat ? resolve(cwd, out) : undefined;
	if (single && (jobs.length > 1 || formats.length > 1)) throw new Error('--out names one file, so pass one template, one size and one --format. For several files, pass a directory.');
	if (single && outFormat !== formats[0]) throw new Error(`--out ends in ${single.split('.').pop()} but --format is ${formats[0]}.`);
	const dir = resolve(cwd, out && !single ? out : 'assets');
	const pictures = await picturesFrom(merged, cwd, typeof o.image !== 'string' && typeof o.input === 'string' && typeof file.image === 'string' ? dirname(resolve(cwd, o.input)) : cwd);
	// Every design is made and laid out before anything is written, so a failure leaves nothing half done.
	const drawn = jobs.map((job) => {
		const d = designOf({ template: job.template, size: job.size, width, height, set: o.all ? settingsForAll(job.template, set) : set, partner: !!pictures.partner });
		return checked(d, drawFormats(d, pictures, formats, scale), !!pictures.partner);
	});
	const files: OutFile[] = [];
	for (const { d, r } of drawn) files.push(...writeDesign(d, r, single ? single.replace(EXT, '') : join(dir, baseName(d)), cwd, scale));
	report(o, files);
}

/** What was drawn, once it passes the rules a design keeps. */
function checked(d: Design, r: ReturnType<typeof drawFormats>, partner: boolean) {
	const copy = Object.fromEntries(Object.entries(d.copy).filter(([k, v]) => v.trim() && !(partner && k === 'partner-name') && !(d.size === 'avatar')));
	checkPlain(partner ? 'partner-logo' : d.template, d, r.layers, copy, r.files.png);
	return { d, r };
}
/** With --all, each template gets the copy it has a place for. */
function settingsForAll(template: string, set: Settings): Settings {
	const slots = imageDoc().templates[template as Template].slots;
	return Object.fromEntries(Object.entries(set).filter(([k]) => !COPY.includes(k) || slots.includes(k)).filter(([k]) => k !== 'progress' || template === 'loader')) as Settings;
}

async function picturesFrom(o: Record<string, unknown>, cwd: string, base: string) {
	return { picture: await pictureAt(typeof o.image === 'string' ? base : cwd, typeof o.image === 'string' ? o.image : undefined), partner: typeof o.partner === 'string' ? await readPicture(cwd, o.partner, 800) : null };
}

const baseName = (d: Design) => `${d.template}-${d.size === 'custom' ? `${d.w}x${d.h}` : d.size}${d.theme === 'light' ? '' : `-${d.theme}`}`;

function writeDesign(d: Design, r: ReturnType<typeof drawFormats>, base: string, cwd: string, scale: number): OutFile[] {
	const files: OutFile[] = [];
	const f = frameOf(d);
	for (const [format, data] of Object.entries(r.files) as [Format, Buffer][]) {
		write(`${base}.${format}`, data);
		const k = format === 'svg' || format === 'pdf' ? 1 : scale;
		const warning = format === 'svg' || format === 'pdf' ? undefined : overLimit(d.size, data.length);
		files.push({ path: display(cwd, `${base}.${format}`), format, template: d.template, size: d.size, theme: d.theme, width: Math.round(f.w * k), height: Math.round(f.h * k), bytes: data.length, ...(warning ? { warning } : {}) });
	}
	return files;
}

function report(o: Opts, files: OutFile[]) {
	for (const f of files) if (f.warning && !o.json) process.stderr.write(`${color.yellow('warning')} ${f.path}: ${String(f.warning)}\n`);
	emit(o, { files }, () => files.map((f) => `${f.path}  ${f.width}x${f.height}`).join('\n'));
}

/** Several images from one file, alike, numbered 1/n. */
async function runCarousel(positional: string | undefined, o: Opts, path: string, formats: Format[], scale: number, out: string | undefined, cwd: string) {
	const abs = resolve(cwd, path);
	const doc = readJson(abs, path);
	const slides = doc.slides;
	if (!Array.isArray(slides) || slides.length < 2 || slides.length > 20) throw new Error(`${path} needs a "slides" list of 2 to 20 slides.`);
	const { slides: _s, numbering, ...rest } = doc;
	if (numbering !== undefined && typeof numbering !== 'boolean') throw new Error(`${path}: "numbering" is true (the default) or false.`);
	const shared = inputOf(rest, path);
	if (extOf(out)) throw new Error('A carousel is several files: pass a directory to --out.');
	const flags = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
	const dir = resolve(cwd, out ?? 'assets');
	const size = sizeId(String(o.size ?? shared.size ?? 'portrait'));
	if (!['square', 'portrait', 'linkedin-square', 'story', 'custom'].includes(size)) throw new Error(`A carousel is square, portrait, linkedin-square, story or custom, not ${size}.`);
	const drawn = [];
	for (const [i, raw] of slides.entries()) {
		const where = `${path}, slide ${i + 1}`;
		if (!raw || typeof raw !== 'object') throw new Error(`${where} is not an object.`);
		const s = { ...shared, ...inputOf(raw as Record<string, unknown>, where) };
		if (raw.size || raw.width || raw.height || raw.theme) throw new Error(`${where}: the size and the theme are the whole carousel's; set them beside "slides".`);
		const template = String(positional ?? o.template ?? s.template ?? 'globe');
		const set = settingsFrom({ ...s, ...Object.fromEntries(Object.entries(flags).filter(([k]) => ['theme', 'lockup', 'seed', 'sample'].includes(k))) });
		if (numbering !== false && set.number === undefined && imageDoc().templates[template as Template]?.slots.includes('number')) set.number = `${i + 1}/${slides.length}`;
		try {
			const pictures = await picturesFrom(s, dirname(abs), dirname(abs));
			const d = designOf({ template, size, width: num('width', s.width, 160, 4000, { integer: true }), height: num('height', s.height, 160, 4000, { integer: true }), set, partner: !!pictures.partner });
			drawn.push(checked(d, drawFormats(d, pictures, formats, scale), !!pictures.partner));
		} catch (err) {
			throw new Error(`${where}: ${(err as Error).message}`);
		}
	}
	const files: OutFile[] = [];
	for (const [i, { d, r }] of drawn.entries()) files.push(...writeDesign(d, r, join(dir, `carousel-${String(i + 1).padStart(2, '0')}-${d.template}`), cwd, scale).map((f) => ({ ...f, slide: i + 1 })));
	report(o, files);
}
