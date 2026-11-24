import { dirname, resolve } from 'node:path';
import type { Command } from 'commander';
import { readPicture } from '../assets/picture.js';
import { display, pick, write } from '../assets/io.js';
import { STARTERS, starterBlocks, starterIds } from '../assets/starters.js';
import { adapter } from '../design/adapter.js';
import { blockInfo, checkDesign, checkText, composeInfo, create, docText, errorsOf, type DesignDoc } from '../design/index.js';
import { cli } from '../lib/brand.js';
import { emit } from '../lib/output.js';
import { formatsFrom } from './image.js';

// `starter`: a compose design laid out for a graphic no template covers (cards, documents, ads, backgrounds). It writes
// the design file and its pictures after the same check `design` runs; then `design revise` and `design compose` change it.

type Opts = Record<string, string | string[] | boolean | undefined> & { json?: boolean };
const collect = (v: string, prev: string[] = []) => [...prev, v];

export function starterCommand(program: Command) {
	program
		.command('starter [name]')
		.description('A design laid out for what no template covers: quote, stat, launch, pricing, event and hiring cards, comparisons, charts, flows, one-pagers, case studies, letterheads, business cards, signatures, name tags, certificates, ads and backgrounds')
		.option('--set <block.slot=words>', 'words for a block (headline.text="..."); repeat it', collect)
		.option('--image <block=file>', 'a picture for a picture block; repeat it', collect)
		.option('--sample', 'fill every block with its sample words, to see the layout')
		.option('-s, --size <id>', 'another size than the starter\'s (its blocks keep their cells)')
		.option('--theme <name>', 'light (default), night or black')
		.option('-f, --format <list>', 'png, svg, jpg, webp, pdf (default png)')
		.option('-o, --out <name>', 'the design file to write (default <name>.design.json)')
		.option('--list', 'every starter with its size')
		.option('--json', 'JSON output')
		.action(async (name: string | undefined, _o, cmd: Command) => runStarter(name, cmd.optsWithGlobals() as Opts))
		.addHelpText('after', () => ['', 'Examples:', `  ${cli()} starter quote-card --set quote.text="..." --set quote.attribution="Head of platform, Acme"`, `  ${cli()} starter one-pager --sample -o overview`, `  ${cli()} starter --list`, '', `Then: ${cli()} design revise overview "night theme", ${cli()} design compose add overview stat "42%"`].join('\n'));
}

export async function runStarter(name: string | undefined, o: Opts) {
	const cwd = process.cwd();
	if (o.list || !name) {
		const list = STARTERS.map((s) => ({ id: s.id, group: s.group, size: s.size === 'custom' ? `${s.width}x${s.height}` : s.size, description: s.description, blocks: s.blocks.map(([type, , id]) => id ?? type) }));
		if (!name && !o.list) throw new Error(`Name a starter: ${cli()} starter quote-card (one of ${starterIds().join(', ')}; --list shows them).`);
		emit(o, { starters: list }, () => list.map((s) => `${s.id.padEnd(20)} ${s.group.padEnd(11)} ${s.size.padEnd(16)} ${s.description}`).join('\n'));
		return;
	}
	const s = STARTERS.find((x) => x.id === pick('starter', name, starterIds()))!;
	const size = typeof o.size === 'string' ? o.size : s.size;
	const base = create(adapter, 'compose', size, [], size === 'custom' ? { width: s.width, height: s.height } : {}).doc;
	const laid = starterBlocks(s, !!o.sample);
	const doc: DesignDoc = { ...base, ...laid, options: { ...base.options, ...laid.options }, ...(typeof o.theme === 'string' ? { theme: o.theme } : s.theme ? { theme: s.theme } : {}) };
	for (const pair of (o.set as string[] | undefined) ?? []) {
		const at = pair.indexOf('=');
		const key = at > 0 ? pair.slice(0, at).trim() : '';
		const [block, slot] = key.split('.');
		const b = doc.blocks!.find((x) => x.id === block);
		if (!b) throw new Error(`The ${s.id} starter has no block "${block}". Its blocks: ${doc.blocks!.map((x) => x.id).join(', ')}.`);
		const info = blockInfo(adapter, b.type);
		if (!info.copy.some((c) => c.id === slot)) throw new Error(`A ${b.type} block takes ${info.copy.map((c) => `${block}.${c.id}`).join(', ') || 'no words'}, not "${key}".`);
		doc.copy[key] = pair.slice(at + 1).replace(/\\n/g, '\n');
	}
	const pictures: string[] = [];
	for (const pair of (o.image as string[] | undefined) ?? []) {
		const [block, file] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
		if (!doc.blocks!.some((x) => x.id === block && x.type === 'picture')) throw new Error(`The ${s.id} starter has no picture block "${block}". Its pictures: ${doc.blocks!.filter((x) => x.type === 'picture').map((x) => x.id).join(', ') || 'none'}.`);
		await readPicture(cwd, file);
		doc.images[block] = file;
		pictures.push(block);
	}
	// Nothing is made up: every block that needs words or a picture gets them, or the command says which.
	const missing = doc.blocks!.flatMap((b) => {
		const info = blockInfo(adapter, b.type);
		return [...info.copy.filter((c) => c.required && !doc.copy[`${b.id}.${c.id}`]?.trim()).map((c) => `--set ${b.id}.${c.id}="..."`), ...(info.image?.required && !doc.images[b.id] ? [`--image ${b.id}=file.png`] : [])];
	});
	if (missing.length) throw new Error(`The ${s.id} starter needs ${missing.join(' ')} (or --sample to see it with sample words).`);
	const path = resolve(cwd, typeof o.out === 'string' ? (o.out.endsWith('.json') ? o.out : `${o.out}.design.json`) : `${s.id}.design.json`);
	const formats = formatsFrom(o.format, ['png']);
	const r = await adapter.render(doc, cwd, { formats, scale: 1 });
	const findings = checkDesign({ doc, info: composeInfo(adapter, doc), layers: r.layers, adapter, png: r.files.png });
	if (errorsOf(findings).length) throw new Error(`The ${s.id} starter breaks a rule with these words, so nothing was written.\n${checkText(findings)}`);
	// Paths in the file are relative to it.
	for (const b of pictures) doc.images[b] = display(dirname(path), resolve(cwd, doc.images[b]!));
	write(path, docText(doc));
	const files = [display(cwd, path)];
	for (const [ext, data] of Object.entries(r.files)) {
		const f = path.replace(/\.design\.json$|\.json$/, `.${ext}`);
		write(f, Buffer.from(data));
		files.push(display(cwd, f));
	}
	emit(o, { ok: true, starter: s.id, size: doc.size, files, check: { errors: 0, findings } }, () => [...files, checkText(findings), `Change it: ${cli()} design revise ${display(cwd, path)} "..."`].join('\n'));
}
