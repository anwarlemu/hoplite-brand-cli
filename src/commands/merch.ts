import { join, resolve } from 'node:path';
import type { Command } from 'commander';
import { display, num, pick, write, type OutFile } from '../assets/io.js';
import { findItem, merchCatalog, merchItems, renderItem, PX_PER_IN } from '../assets/merch.js';
import { readPicture } from '../assets/picture.js';
import { cli } from '../lib/brand.js';
import { emit } from '../lib/output.js';

// `merch`: print files only (never mockups). SVG at physical size and PNG at 300 dpi, bleed included.

type Opts = Record<string, string | boolean | undefined> & { json?: boolean };

export function merchCommand(program: Command) {
	program
		.command('merch [item]')
		.description('Merch print files (cap, tee front and back, hoodie, tote, mug wrap, sticker with die line, sticker sheet, posters at 18x24, A2 and A3, notebook, lanyard, socks): SVG at physical size, 300 dpi PNG and PDF with bleed')
		.option('--item <id>', 'cap-front, tee-front, tee-back, hoodie-front, tote, mug-wrap, sticker or poster')
		.option('-v, --variant <id>', 'light or night (theme ground to the bleed); accent, ink or light-ink (transparent ground); each item names its own')
		.option('--theme <name>', 'the same as --variant')
		.option('--headline <text>', 'tee-back and poster: the line')
		.option('--url <text>', 'tee-back and poster: the address (the brand\'s own unless passed; "" for none)')
		.option('--sample', 'fill in sample copy')
		.option('--image <file>', 'poster: any picture, in the globe\'s place')
		.option('--seed <n>', 'which globe or cube is drawn')
		.option('--dpi <n>', 'PNG resolution, 72 to 600', String(PX_PER_IN))
		.option('--guides', 'draw the trim and safe lines for proofing')
		.option('-f, --format <format>', 'svg, png, pdf, both (svg and png) or all', 'both')
		.option('-o, --out <dir>', 'output directory (default merch/)')
		.option('--all', 'every item in every variant')
		.option('--list', 'items with trim, bleed, safe area, variants and sources')
		.option('--json', 'JSON output')
		.action(async (item: string | undefined, _o, cmd: Command) => runMerch(item, cmd.optsWithGlobals() as Opts))
		.addHelpText('after', () => [
			'',
			'Examples:',
			`  ${cli()} merch tee-front --variant accent`,
			`  ${cli()} merch sticker --variant night --guides     (trim, safe and die lines for proofing)`,
			`  ${cli()} merch poster --headline "A workstation for your army of coding agents." --image hero.png`,
			`  ${cli()} merch --all --dpi 150 --out merch`,
			'',
			'Sizes are conventions (common vendor print areas): confirm with the vendor template. The sticker SVG holds a CutContour path (the die line, the brand hexagon), not printed.',
		].join('\n'));
}

async function runMerch(positional: string | undefined, o: Opts) {
	const cwd = process.cwd();
	if (o.list) {
		const cat = merchCatalog();
		emit(o, cat, () => cat.items.map((i) => `${i.id.padEnd(13)} ${`${i.trim.width} x ${i.trim.height} in`.padEnd(14)} bleed ${String(i.bleed).padEnd(6)} safe ${String(i.safe).padEnd(6)} ${`${i.pixels.width}x${i.pixels.height}px`.padEnd(12)} ${i.variants.join(', ')}\n${' '.repeat(14)}${i.method}. ${i.source}`).join('\n'));
		return;
	}
	const format = pick('format', String(o.format ?? 'both'), ['svg', 'png', 'pdf', 'both', 'all'] as const);
	const dpi = num('dpi', o.dpi, 72, 600, { integer: true }) ?? PX_PER_IN;
	if (o.all && (o.headline !== undefined || o.image !== undefined)) throw new Error('--all writes every item as it is; pass one item to give it copy or a picture.');
	const slots: Record<string, string> = {};
	for (const k of ['headline', 'url']) if (typeof o[k] === 'string') slots[k] = o[k] as string;
	const named = positional ?? (typeof o.item === 'string' ? o.item : undefined);
	const jobs: { id: string; variant?: string }[] = [];
	if (o.all) {
		if (named) throw new Error('Pass an item or --all, not both.');
		for (const i of merchItems()) for (const v of i.variants) jobs.push({ id: i.id, variant: v });
	} else {
		if (!named) throw new Error(`Name an item: ${cli()} merch tee-front (--list shows them).`);
		jobs.push({ id: findItem(named).id, variant: typeof o.variant === 'string' ? o.variant : typeof o.theme === 'string' ? o.theme : undefined });
	}
	const pic = typeof o.image === 'string' ? await readPicture(cwd, o.image, 2400) : null;
	const seed = num('seed', o.seed, 1, 1_000_000_000, { integer: true });
	const dir = resolve(cwd, typeof o.out === 'string' ? o.out : 'merch');
	const files: OutFile[] = [];
	for (const job of jobs) {
		const item = findItem(job.id);
		const r = renderItem(item, { variant: job.variant, slots: o.all ? {} : slots, sample: !!o.sample, picture: o.all ? null : pic, seed, guides: !!o.guides, dpi, png: ['png', 'both', 'all'].includes(format), svg: ['svg', 'both', 'all'].includes(format), pdf: ['pdf', 'all'].includes(format) });
		const base = join(dir, `${item.id}-${r.variant}`);
		const inches = `${r.widthIn} x ${r.heightIn} in`;
		if (r.svg) {
			write(`${base}.svg`, r.svg);
			files.push({ path: display(cwd, `${base}.svg`), format: 'svg', item: item.id, variant: r.variant, inches, width: Math.round(r.widthIn * PX_PER_IN), height: Math.round(r.heightIn * PX_PER_IN) });
		}
		if (r.pdf) {
			write(`${base}.pdf`, r.pdf);
			files.push({ path: display(cwd, `${base}.pdf`), format: 'pdf', item: item.id, variant: r.variant, inches, dpi, width: r.width, height: r.height });
		}
		if (r.png) {
			write(`${base}.png`, r.png);
			files.push({ path: display(cwd, `${base}.png`), format: 'png', item: item.id, variant: r.variant, inches, dpi, width: r.width, height: r.height });
		}
	}
	emit(o, { files, dpi, note: merchCatalog().note }, () => files.map((f) => `${f.path}  ${f.inches}${f.format === 'png' ? `, ${f.width}x${f.height} px at ${f.dpi} dpi` : ''}`).concat(merchCatalog().note).join('\n'));
}
