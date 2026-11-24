import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadImage } from '@napi-rs/canvas';
import type { Command } from 'commander';
import { scratch, surface, toPng, tokenColor } from '../assets/canvas.js';
import { display, write } from '../assets/io.js';
import { brand, cli } from '../lib/brand.js';
import { pkgPath } from '../lib/paths.js';
import { emit } from '../lib/output.js';

// `icons`: the favicon set and app icons from the brand's own app icon (brand/logo/icon.svg): favicon.ico (16, 32 and
// 48 inside), PNGs at 16, 32, 180 (apple-touch), 192 and 512, a maskable 512 (the mark inside the 80 percent safe circle
// on a full-bleed ground), the SVG itself, and the web manifest lines. Nothing is redrawn but the maskable icon, which
// sets the app icon on its own ink, inside the safe circle.

/** An ICO holding PNG images (every browser and Windows since Vista read PNG entries). */
export function ico(pngs: { size: number; data: Buffer }[]): Buffer {
	const head = Buffer.alloc(6 + pngs.length * 16);
	head.writeUInt16LE(0, 0);
	head.writeUInt16LE(1, 2);
	head.writeUInt16LE(pngs.length, 4);
	let at = head.length;
	pngs.forEach((p, i) => {
		const o = 6 + i * 16;
		head[o] = p.size >= 256 ? 0 : p.size;
		head[o + 1] = p.size >= 256 ? 0 : p.size;
		head.writeUInt16LE(1, o + 4);
		head.writeUInt16LE(32, o + 6);
		head.writeUInt32LE(p.data.length, o + 8);
		head.writeUInt32LE(at, o + 12);
		at += p.data.length;
	});
	return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

export async function iconSet(): Promise<Record<string, Buffer>> {
	const svg = readFileSync(pkgPath('brand', 'logo', 'icon.svg'));
	const img = await loadImage(svg);
	const png = (size: number) => {
		const { canvas, ctx } = scratch(size, size);
		ctx.drawImage(img, 0, 0, size, size);
		const s = surface(size, size);
		s.ctx.drawImage(canvas, 0, 0);
		return toPng(s);
	};
	const out: Record<string, Buffer> = { 'icon.svg': svg };
	for (const n of [16, 32, 48]) out[`favicon-${n}.png`] = png(n);
	out['favicon.ico'] = ico([16, 32, 48].map((n) => ({ size: n, data: out[`favicon-${n}.png`]! })));
	out['apple-touch-icon.png'] = png(180);
	out['icon-192.png'] = png(192);
	out['icon-512.png'] = png(512);
	// Maskable: the app icon on a full-bleed ground of its own ink, scaled into the middle 80 percent every mask keeps.
	const m = surface(512, 512);
	m.ctx.fillStyle = tokenColor('ink');
	m.ctx.fillRect(0, 0, 512, 512);
	m.ctx.drawImage(img, 512 * 0.1, 512 * 0.1, 512 * 0.8, 512 * 0.8);
	out['icon-maskable-512.png'] = toPng(m);
	out['site.webmanifest'] = Buffer.from(`${JSON.stringify({ name: brand().name, icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2)}\n`);
	return out;
}

export function iconsCommand(program: Command) {
	program
		.command('icons')
		.description('The favicon set and app icons from the brand\'s app icon: favicon.ico, 16 to 512 PNGs, apple-touch, maskable, SVG and the web manifest')
		.option('-o, --out <dir>', 'output directory (default icons/)')
		.option('--json', 'JSON output')
		.action(async (_o, cmd: Command) => {
			const o = cmd.optsWithGlobals() as { out?: string; json?: boolean };
			const cwd = process.cwd();
			const dir = resolve(cwd, o.out ?? 'icons');
			const files = Object.entries(await iconSet()).map(([name, data]) => {
				write(join(dir, name), data);
				return display(cwd, join(dir, name));
			});
			const head = ['<link rel="icon" href="/favicon.ico" sizes="48x48">', '<link rel="icon" href="/icon.svg" type="image/svg+xml">', '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/site.webmanifest">'];
			emit(o, { files, head }, () => [...files, '', 'In <head>:', ...head.map((h) => `  ${h}`), '', `Social avatars: ${cli()} image logo --size avatar.`].join('\n'));
		});
}
