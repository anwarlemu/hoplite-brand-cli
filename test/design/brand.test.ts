import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { afterAll, describe, expect, it } from 'vitest';
import { pixelsOf, surface } from '../../src/assets/canvas.js';
import { compose, safeOf, smallest } from '../../src/assets/compose.js';
import { renderSlide, slideTypes } from '../../src/assets/deck.js';
import { designOf, imageSizes, renderDesign, sizesOf } from '../../src/assets/image.js';
import { colorsOf, TEMPLATES } from '../../src/assets/og.js';
import { pictureFrom } from '../../src/assets/picture.js';
import { plain, wordsOf } from '../../src/assets/text.js';
import { PLATFORMS } from '../../src/design/platforms.js';
import { adapter } from '../../src/design/adapter.js';
import { STARTERS } from '../../src/assets/starters.js';
import { checkDesign, create, errorsOf } from '../../src/design/index.js';
import { buildIllustration } from '../../src/illustrate/build.js';

// What this brand's engine promises beside the shared conformance suite.

const tmp = mkdtempSync(join(tmpdir(), 'hop-design-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const bin = join(__dirname, '..', '..', 'bin.js');
const run = (args: string[]) => spawnSync('node', [bin, ...args], { cwd: tmp, encoding: 'utf8' });
const LONG = 'Everything your agents need to search, buy and reply in one place';
const copyFor = (t: string, headline = LONG) => ({ ...(t === 'logo' ? {} : { headline }), ...(t === 'partner' ? { 'partner-name': 'Acme' } : {}) });

describe('images', () => {
	it('draw the shared platform sizes at their pixels, out of what each platform covers', () => {
		const ids = imageSizes();
		for (const p of PLATFORMS) {
			const s = ids.find((x) => x.id === p.id)!;
			expect(s, p.id).toMatchObject({ width: p.width, height: p.height });
			// Sizes only compose designs use are laid out by the core's grid, which reads the zones itself.
			if (s.only && !s.only.length) continue;
			const { area, avoid } = safeOf({ size: p.id, w: p.width, h: p.height });
			for (const z of p.avoid) {
				// Every covered zone is outside our safe area or inside a box we keep clear.
				const r = { x: z.rect.x * p.width, y: z.rect.y * p.height, w: z.rect.w * p.width, h: z.rect.h * p.height };
				const outside = r.x + r.w <= area.x + 1 || r.x >= area.x + area.w - 1 || r.y + r.h <= area.y + 1 || r.y >= area.y + area.h - 1;
				const kept = avoid.some((a) => a.x <= r.x + 1 && a.y <= r.y + 1 && a.x + a.w >= r.x + r.w - 1 && a.y + a.h >= r.y + r.h - 1);
				expect(outside || kept, `${p.id}: ${z.name}`).toBe(true);
			}
			expect(smallest({ size: p.id, w: p.width, h: p.height }), p.id).toBeGreaterThanOrEqual((8 * p.width) / p.shown);
		}
	});

	it('draw every word of a long headline at every size, or say how much fits', () => {
		for (const t of TEMPLATES)
			for (const size of sizesOf(t).filter((s) => s !== 'avatar')) {
				const head = compose(designOf({ template: t, size, set: copyFor(t) })).layers.find((l) => l.id === 'headline');
				if (t !== 'logo') expect(head?.text?.drawn, `${t} ${size}`).toBe(LONG);
			}
		expect(() => compose(designOf({ template: 'globe', size: 'x-banner', set: { headline: `${LONG} `.repeat(6) } }))).toThrow(/headline is too long for globe at x-banner: \d+ characters, and about \d+ fit/);
	});

	it('draw nothing that was not passed, and fill slots only with sample', () => {
		for (const t of TEMPLATES) {
			const texts = compose(designOf({ template: t, set: t === 'partner' ? { 'partner-name': 'Acme' } : {} })).layers.filter((l) => l.text && !l.text.own && l.id !== 'partner-name');
			expect(texts.map((l) => l.id), t).toEqual([]);
			const sample = compose(designOf({ template: t, set: { sample: true } })).layers.filter((l) => l.text && !l.text.own);
			expect(sample.every((l) => l.text!.sample || l.id === 'progress'), t).toBe(true);
		}
		expect(() => designOf({ template: 'logo', set: { headline: 'Hi' } })).toThrow(/no place for --headline/);
		expect(() => designOf({ template: 'partner' })).toThrow(/needs --partner-name/);
	});

	it('refuse letters the brand faces do not have', () => {
		for (const [text, ch] of [['Ship it 🚀', '🚀'], ['Привет', 'П'], ['エージェント', 'エ']] as const) expect(() => compose(designOf({ template: 'globe', set: { headline: text } }))).toThrow(ch);
		expect(compose(designOf({ template: 'globe', set: { headline: 'Façade, Łódź & “señor”' } })).layers.find((l) => l.id === 'headline')?.text?.drawn).toBe('Façade, Łódź & “señor”');
	});

	it('keep stars that are not marks, and punctuation beside a marked word', () => {
		expect(plain('5 * 3 = 15')).toBe('5 * 3 = 15');
		expect(plain('What it *needs*.')).toBe('What it needs.');
		expect(wordsOf('*needs*.')[0]).toHaveLength(1);
		expect(plain('\\*real\\*')).toBe('*real*');
	});

	it('fade a dome into the ground before its foot', () => {
		// Without grain, the last rows above the foot rule hold only the ground between the rules.
		const d = designOf({ template: 'horizon', size: 'og', set: { headline: 'Agents, at work', grain: 0, 'foot-left': '' } });
		const plan = compose(d);
		const s = surface(1200, 630);
		plan.paint(s.ctx);
		const { data } = pixelsOf(s);
		const bg = colorsOf('light').bg;
		const want = [1, 3, 5].map((i) => Number.parseInt(bg.slice(i, i + 2), 16));
		const art = plan.layers.find((l) => l.id === 'art')!;
		const foot = Math.round(Math.max(...art.ink!.map((r) => r.y + r.h)));
		for (let x = 0; x < 1200; x++) for (const y of [foot - 2, foot - 1]) for (let c = 0; c < 3; c++) expect(Math.abs(data[(y * 1200 + x) * 4 + c]! - want[c]!)).toBeLessThanOrEqual(10);
	});

	it('write small SVGs with dashes as strokes', () => {
		for (const t of TEMPLATES) {
			const svg = renderDesign(designOf({ template: t, set: copyFor(t) }), {}, { png: false, svg: true }).svg!;
			expect(svg.length, t).toBeLessThan(90_000);
			expect(svg).not.toContain('NaN');
			if (t !== 'loader') expect(svg).toContain('stroke-dasharray');
		}
	});

	it('refuse damaged and empty pictures, and place a see-through one whole', async () => {
		const c = createCanvas(60, 40);
		c.getContext('2d').fillRect(20, 10, 20, 20);
		const png = c.toBuffer('image/png');
		expect((await pictureFrom(png)).clear).toBe(true);
		await expect(pictureFrom(png.subarray(0, png.length - 20))).rejects.toThrow(/cut short/);
		await expect(pictureFrom(createCanvas(10, 10).toBuffer('image/png'))).rejects.toThrow(/nothing in it/);
		await expect(pictureFrom(Buffer.from('hello there, not a picture'))).rejects.toThrow(/is not a PNG/);
	});

	it('write several sizes, every format, and a numbered carousel', () => {
		const r = run(['image', 'globe', '--headline', 'Hi', '--size', 'og,square', '--format', 'png,jpg,webp,pdf,svg', '--out', 'many', '--json']);
		expect(r.status, r.stderr).toBe(0);
		expect(JSON.parse(r.stdout).files).toHaveLength(10);
		writeFileSync(join(tmp, 'c.json'), JSON.stringify({ size: 'square', slides: [{ headline: 'One' }, { template: 'cube', headline: 'Two' }] }));
		const k = run(['image', '--carousel', 'c.json', '--format', 'svg', '--out', 'car', '--json']);
		expect(k.status, k.stderr + k.stdout).toBe(0);
		expect(JSON.parse(k.stdout).files).toHaveLength(2);
		const bad = run(['image', 'globe', '--headline', `${LONG} `.repeat(9), '--size', 'og,x-banner', '--out', 'none']);
		expect(bad.status).toBe(1);
	});
});

describe('the logo', () => {
	it('keeps its clear space from words and art at every anchor, in every layout and size', { timeout: 600_000 }, async () => {
		const problems: string[] = [];
		let drawn = 0;
		for (const t of adapter.templates().filter((x) => x.kind === 'image' || x.kind === 'slide')) {
			const logo = t.layers.find((l) => l.id === 'logo');
			if (!logo) continue;
			const copy = Object.fromEntries(t.copy.filter((c) => ['headline', 'body', 'partner-name', 'quote', 'stat', 'items', 'number'].includes(c.id)).map((c) => [c.id, c.id === 'partner-name' ? 'Acme' : c.id === 'stat' ? '42%' : c.id === 'number' ? '01' : c.id === 'headline' || c.id === 'quote' ? LONG : 'Every agent gets its own branch and its own sandbox']));
			const pics = t.images.filter((i) => i.required).map((i) => ({ op: 'image' as const, slot: i.id, value: join(__dirname, '../../brand/logo/icon-512.png') }));
			for (const size of t.sizes.filter((x) => x !== 'custom' && x !== 'avatar'))
				for (const anchor of [undefined, ...(logo.can.anchors ?? [])]) {
					let doc;
					try {
						doc = create(adapter, t.id, size, [...Object.entries(copy).map(([slot, value]) => ({ op: 'copy' as const, slot, value })), ...pics, ...(anchor ? [{ op: 'layer' as const, layer: 'logo', set: { anchor } }] : [])]).doc;
					} catch {
						continue;
					}
					let r;
					try {
						r = await adapter.render(doc, '/', { formats: [], scale: 1 });
					} catch (err) {
						expect((err as Error).message, `${t.id} ${size} ${anchor}`).toMatch(/too long|does not fit|cannot fit|shorten/i);
						continue;
					}
					const l = r.layers.find((x) => x.kind === 'logo');
					if (!l) continue;
					drawn++;
					const q = l.logo!.clear;
					const zone = { x: l.box.x - q, y: l.box.y - q, w: l.box.w + 2 * q, h: l.box.h + 2 * q };
					for (const o of r.layers) {
						if (o === l || o.over?.includes('logo') || (o.kind !== 'text' && o.kind !== 'art' && o.kind !== 'picture')) continue;
						const hit = (o.ink?.length ? o.ink : [o.box]).some((b) => b.x < zone.x + zone.w - 0.5 && b.x + b.w > zone.x + 0.5 && b.y < zone.y + zone.h - 0.5 && b.y + b.h > zone.y + 0.5);
						if (hit) problems.push(`${t.id} ${size} logo ${anchor ?? 'as laid out'}: ${o.id} inside its clear space`);
					}
					const findings = errorsOf(checkDesign({ doc, info: t, layers: r.layers, adapter })).filter((f) => f.rule.startsWith('logo'));
					for (const f of findings) problems.push(`${t.id} ${size} logo ${anchor ?? 'as laid out'}: ${f.message}`);
				}
		}
		expect(problems.join('\n')).toBe('');
		expect(drawn).toBeGreaterThan(200);
	});
});

describe('more slides', () => {
	it('draws agenda, timeline, team, chart, comparison, image grid and questions slides, checked, and needs their words', () => {
		const img = join(__dirname, '../../brand/reference/site-home-desktop.jpg');
		writeFileSync(join(tmp, 'more.json'), JSON.stringify({ slides: [...['agenda', 'timeline', 'team', 'chart', 'comparison', 'qa'].map((type) => ({ type, sample: true })), { type: 'chart', kind: 'donut', data: 'Plan 40 | Build 35 | Review 25' }, { type: 'image-grid', images: [img, img] }] }));
		const r = run(['deck', '--input', 'more.json', '--format', 'png,pdf', '--out', 'more', '--json']);
		expect(r.status, r.stderr + r.stdout).toBe(0);
		expect(JSON.parse(r.stdout).files.find((f: { format: string }) => f.format === 'pdf').pages).toBe(8);
		writeFileSync(join(tmp, 'bad.json'), JSON.stringify({ slides: [{ type: 'timeline' }] }));
		expect(run(['deck', '--input', 'bad.json']).stderr).toContain('needs "items"');
	});
});

describe('starters', () => {
	it('every starter draws clean with its sample words, and refuses to draw without words it needs', { timeout: 300_000 }, () => {
		const img = join(__dirname, '../../brand/reference/site-home-desktop.jpg');
		for (const s of STARTERS) {
			const pics = s.blocks.filter(([t]) => t === 'picture').flatMap(([, , id]) => ['--image', `${id ?? 'picture'}=${img}`]);
			const r = run(['starter', s.id, '--sample', ...pics, '-o', `st-${s.id}`, '--json']);
			expect(r.status, `${s.id}: ${r.stdout}${r.stderr}`).toBe(0);
		}
		const bare = run(['starter', 'quote-card']);
		expect(bare.status).toBe(1);
		expect(bare.stderr).toContain('--set quote.text');
	});
});

describe('slides and illustrations', () => {
	it('need their own words, and draw them whole', () => {
		for (const t of slideTypes()) {
			const r = renderSlide({ type: t, sample: true }, { png: false, svg: true });
			for (const l of r.layers.filter((l) => l.text)) expect(l.text!.drawn, `${t} ${l.id}`).toBe(l.text!.asked);
		}
		expect(() => renderSlide({ type: 'cover' })).toThrow(/needs "headline"/);
		expect(renderSlide({ type: 'quote', title: 'We ship' }, { png: false, svg: true }).layers.find((l) => l.id === 'quote')?.text?.drawn).toBe('We ship');
	});

	it('draw no label or figure that was not passed, and fade a dome on no ground with a mask', () => {
		expect(buildIllustration({ subject: 'loader', scale: 1 }).layers.filter((l) => l.text)).toEqual([]);
		expect(buildIllustration({ subject: 'dome', settings: { palette: 'transparent' }, scale: 1 }).svg).toContain('<mask');
	});
});

describe('the command', () => {
	it('draws every slide type from its own flags, checked', () => {
		for (const args of [['cover', '--title', 'A title', '--body', 'A note', '--note2', 'Another', '--badge', 'New'], ['section', '--number', '01', '--title', 'A section'], ['statement', '--headline', 'One line', '--foot-right', 'A line'], ['bullets', '--headline', 'Points', '--items', 'One | Two | Three'], ['stat', '--stat', '42%', '--title', 'of them', '--body', 'A note'], ['quote', '--quote', 'We ship every day', '--attribution', 'Head of engineering, Acme'], ['image', '--title', 'Look'], ['end', '--url', 'acme.example', '--tagline', 'A line']]) {
			const r = run(['deck', ...args, '--format', 'svg,pdf', '--out', `deck-${args[0]}`]);
			expect(r.status, `${args.join(' ')}\n${r.stderr}`).toBe(0);
		}
	});

	it('leaves the file as it was when a request is off brand', () => {
		expect(run(['design', 'new', 'globe', '--size', 'x-banner', '--headline', 'Agents, at work', '-o', 'b']).status).toBe(0);
		const before = readFileSync(join(tmp, 'b.design.json'), 'utf8');
		for (const ask of ['make it purple', 'use comic sans', 'add a drop shadow', 'stretch the logo']) {
			expect(run(['design', 'revise', 'b', ask]).status, ask).toBe(1);
			expect(readFileSync(join(tmp, 'b.design.json'), 'utf8')).toBe(before);
		}
		expect(run(['design', 'edit', 'b', '--layer', 'headline.scale=3']).stderr).toContain('0.5 to 2');
		const r = run(['design', 'revise', 'b', 'logo top right, darker theme', '--json']);
		expect(JSON.parse(r.stdout)).toMatchObject({ ok: true, check: { errors: 0 } });
	});

	it('is in the manifest with its templates, layers, phrases and rules', () => {
		const doc = JSON.parse(run(['manifest', '--json']).stdout);
		expect(doc.commands.map((c: { name: string }) => c.name)).toContain('design');
		expect(doc.design.templates.map((t: { id: string }) => t.id)).toEqual(expect.arrayContaining(['globe', 'slide-cover', 'poster', 'illustration-globe', 'video-loader']));
		expect(doc.design.rules.length).toBeGreaterThan(8);
	});
});

describe('icons, emails and motion pieces', () => {
	it('writes the icon set, emails with only the words passed, and the stat and lower-third stills', () => {
		const icons = run(['icons', '--out', 'ic', '--json']);
		expect(icons.status, icons.stderr).toBe(0);
		expect(readFileSync(join(tmp, 'ic', 'favicon.ico')).readUInt16LE(4)).toBe(3);
		writeFileSync(join(tmp, 'n.json'), JSON.stringify({ title: 'What shipped', stories: [{ title: 'Reviews', text: 'Before you look.' }] }));
		expect(run(['email', 'newsletter', '-i', 'n.json', '-o', 'n.html']).status).toBe(0);
		const html = readFileSync(join(tmp, 'n.html'), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
		expect(html).toContain('What shipped');
		expect(html).not.toMatch(/Read more|Unsubscribe|Total/);
		writeFileSync(join(tmp, 'a.json'), JSON.stringify({ title: 'x' }));
		expect(run(['email', 'announcement', '-i', 'a.json']).stderr).toContain('needs "body"');
		expect(run(['video', 'stat', '--stat', '1,240', '--still', '3', '--out', 'stat.png']).status).toBe(0);
		expect(run(['video', 'lower-third', '--name', 'Head of platform', '--still', '2', '--out', 'lt.png']).status).toBe(0);
		expect(run(['video', 'stat', '--still', '1']).stderr).toContain('needs --stat');
	});
});
