// Writes the docs site's asset gallery by running the CLI itself (dist/, so build first): share images, social posts,
// slides, merch, illustrations and a still of each motion piece, plus one short MP4 when ffmpeg is installed.
// usage: node scripts/build-assets-docs.mjs   (writes apps/www/public/assets-examples/ and its examples.json)
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'apps', 'www', 'public', 'assets-examples');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const cli = (args) => JSON.parse(execFileSync('node', [join(root, 'bin.js'), ...args, '--json'], { cwd: out, encoding: 'utf8', maxBuffer: 1 << 26 }));
const ex = { image: [], social: [], deck: [], merch: [], illustrate: [], video: [], design: [], carousel: [], starters: [], icons: [] };
const add = (group, id, command, file, width, height) => ex[group].push({ id, command, src: `/assets-examples/${file}`, width, height });

// Copy is passed, as a person passes it; nothing is drawn that is not. The sample copy of brand/assets/image.json.
const doc = JSON.parse(readFileSync(join(root, 'brand', 'assets', 'image.json'), 'utf8'));
const copyOf = (t) => Object.entries(doc.templates[t].sample).filter(([k]) => k !== 'loader-label').flatMap(([k, v]) => [`--${k}`, v]);
const shown = (args) => args.map((a) => (/[^\w.:/-]/.test(a) ? JSON.stringify(a) : a)).join(' ');
for (const [t, theme] of [['globe', 'night'], ['cube', 'light'], ['horizon', 'night'], ['banner', 'black'], ['loader', 'light'], ['logo', 'night'], ['partner', 'light']]) {
	const file = `image-${t}.png`;
	const args = ['image', t, '--theme', theme, ...copyOf(t)];
	cli([...args, '--format', 'png', '--out', file]);
	add('image', t, shown(args), file, 1200, 630);
}
for (const [size, t] of [['square', 'globe'], ['portrait', 'cube'], ['story', 'horizon'], ['x-banner', 'banner'], ['linkedin-banner', 'globe'], ['youtube-thumbnail', 'cube'], ['avatar', 'logo']]) {
	const file = `social-${size}.png`;
	const args = ['image', t, '--size', size, '--theme', 'night', ...(size === 'avatar' ? [] : copyOf(t))];
	cli([...args, '--format', 'png', '--out', file]);
	add('social', size, shown(args), file, doc.sizes[size].w, doc.sizes[size].h);
}
for (const s of ['cover', 'section', 'statement', 'bullets', 'stat', 'quote', 'image', 'end']) {
	cli(['deck', s, '--sample', '--format', 'png', '--out', 'deck']);
	add('deck', s, `deck ${s} --sample`, `deck/slide-01-${s}.png`, 1920, 1080);
}
for (const [item, variant] of [['tee-front', 'accent'], ['tee-back', 'accent'], ['poster', 'night'], ['mug-wrap', 'night'], ['sticker', 'light'], ['tote', 'ink']]) {
	const r = cli(['merch', item, '--variant', variant, '--sample', '--format', 'png', '--dpi', '72', '--out', 'merch']);
	add('merch', item, `merch ${item} --variant ${variant} --sample`, r.files[0].path, r.files[0].width, r.files[0].height);
}
for (const [s, palette] of [['globe', 'night'], ['dome', 'light'], ['cube', 'light'], ['node', 'night'], ['loader', 'light']]) {
	const r = cli(['illustrate', s, '--palette', palette, '--format', 'svg', '--out', `illustrate/${s}`]);
	add('illustrate', s, `illustrate ${s} --palette ${palette}`, r.files[0], r.size.width, r.size.height);
}
for (const [v, size, theme] of [['globe', 'landscape', 'night'], ['cube', 'landscape', 'light'], ['loader', 'landscape', 'light'], ['logo', 'landscape', 'night']]) {
	const file = `video-${v}.png`;
	cli(['video', v, '--size', size, '--theme', theme, '--sample', '--still', '2', '--out', file]);
	add('video', v, `video ${v} --size ${size} --theme ${theme} --sample`, file, 1920, 1080);
}
// A design, revised: each step as it was drawn, the command that made it, and one that was refused.
mkdirSync(join(out, 'design'), { recursive: true });
const design = (args) => {
	const r = spawnSync('node', [join(root, 'bin.js'), 'design', ...args], { cwd: join(out, 'design'), encoding: 'utf8' });
	return { ok: r.status === 0, text: (r.stdout || r.stderr).trim() };
};
const steps = [
	['new', 'globe', '--size', 'x-banner', '--headline', 'A workstation for your army of coding agents', '-o', 'banner'],
	['revise', 'banner', 'make the globe a bit smaller'],
	['revise', 'banner', 'darker theme, logo top right'],
	['revise', 'banner', 'change the headline to "A workstation for an army of *coding agents*"'],
	['edit', 'banner', '--set', 'body=Every agent gets its own branch.'],
	['edit', 'banner', '--template', 'cube'],
	['undo', 'banner'],
];
for (const [i, args] of steps.entries()) {
	const r = design(args);
	if (!r.ok) throw new Error(`design ${args.join(' ')}: ${r.text}`);
	const file = `design/step-${i + 1}.png`;
	copyFileSync(join(out, 'design', 'banner.png'), join(out, file));
	add('design', `step ${i + 1}`, `design ${shown(args)}`, file, 1500, 500);
}
const refused = ['revise', 'banner', 'make it purple with comic sans'];
const no = design(refused);
if (no.ok) throw new Error('An off-brand request was not refused.');
ex.refused = { command: `design ${shown(refused)}`, text: no.text.split('\n').slice(0, 2).join('\n') };
design(['sizes', 'banner', '--to', 'og,square,story,x-banner']);
for (const [size, w, h] of [['og', 1200, 630], ['square', 1080, 1080], ['story', 1080, 1920]]) {
	copyFileSync(join(out, 'design', `banner-${size}.png`), join(out, 'design', `size-${size}.png`));
	add('design', `size ${size}`, `design sizes banner --to ${size}`, `design/size-${size}.png`, w, h);
}
for (const f of readdirSync(join(out, 'design'))) if (!/^(step|size)-/.test(f)) rmSync(join(out, 'design', f));
writeFileSync(join(out, 'carousel.json'), JSON.stringify({ template: 'globe', size: 'square', theme: 'light', slides: [{ headline: 'An orchestrator plans the work.' }, { template: 'cube', headline: 'Every agent gets its own sandbox.' }, { template: 'horizon', headline: 'You review the pull request.' }] }));
for (const f of cli(['image', '--carousel', 'carousel.json', '--format', 'png', '--out', 'carousel']).files) add('carousel', f.path, 'image --carousel carousel.json', f.path, f.width, f.height);
rmSync(join(out, 'carousel.json'));
if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0) {
	cli(['video', 'globe', '--size', 'landscape', '--theme', 'night', '--sample', '--format', 'mp4', '--fps', '24', '--out', '.']);
	ex.loopVideo = '/assets-examples/globe-landscape-night.mp4';
}
// Starters, with their sample words, and the new slides, motion stills and icons.
mkdirSync(join(out, 'starters'), { recursive: true });
const shot = join(root, 'brand', 'reference', 'site-home-desktop.jpg');
for (const st of cli(['starter', '--list']).starters) {
	const pics = st.blocks.filter((b) => ['picture', 'before', 'after'].includes(b)).flatMap((b) => ['--image', `${b}=${shot}`]);
	const r = cli(['starter', st.id, '--sample', ...pics, '-o', `starters/${st.id}`]);
	rmSync(join(out, 'starters', `${st.id}.design.json`));
	add('starters', st.id, `starter ${st.id} --sample`, `starters/${st.id}.png`, r.size.width, r.size.height);
}
writeFileSync(join(out, 'more-deck.json'), JSON.stringify({ slides: ['agenda', 'timeline', 'team', 'chart', 'comparison', 'qa'].map((type) => ({ type, sample: true })) }));
cli(['deck', '--input', 'more-deck.json', '--format', 'png', '--out', 'deck-more']);
rmSync(join(out, 'more-deck.json'));
['agenda', 'timeline', 'team', 'chart', 'comparison', 'qa'].forEach((t, i) => add('deck', t, `deck (a ${t} slide, --sample)`, `deck-more/slide-${String(i + 1).padStart(2, '0')}-${t}.png`, 1920, 1080));
cli(['video', 'stat', '--sample', '--size', 'landscape', '--still', '3', '--out', 'video-stat.png']);
add('video', 'stat', 'video stat --sample', 'video-stat.png', 1920, 1080);
cli(['icons', '--out', 'icons']);
for (const f of ['icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png']) add('icons', f, 'icons', `icons/${f}`, 512, 512);
writeFileSync(join(out, 'examples.json'), `${JSON.stringify(ex, null, '\t')}\n`);
console.log(`asset examples: ${Object.values(ex).filter(Array.isArray).reduce((n, l) => n + l.length, 0)} files in apps/www/public/assets-examples`);
