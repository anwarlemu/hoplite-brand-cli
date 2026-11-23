// Writes the docs site's asset gallery by running the CLI itself (dist/, so build first): share images, social posts,
// slides, merch, illustrations and a still of each motion piece, plus one short MP4 when ffmpeg is installed.
// usage: node scripts/build-assets-docs.mjs   (writes apps/www/public/assets-examples/ and its examples.json)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'apps', 'www', 'public', 'assets-examples');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const cli = (args) => JSON.parse(execFileSync('node', [join(root, 'bin.js'), ...args, '--json'], { cwd: out, encoding: 'utf8', maxBuffer: 1 << 26 }));
const ex = { image: [], social: [], deck: [], merch: [], illustrate: [], video: [] };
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
if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0) {
	cli(['video', 'globe', '--size', 'landscape', '--theme', 'night', '--sample', '--format', 'mp4', '--fps', '24', '--out', '.']);
	ex.loopVideo = '/assets-examples/globe-landscape-night.mp4';
}
writeFileSync(join(out, 'examples.json'), `${JSON.stringify(ex, null, '\t')}\n`);
console.log(`asset examples: ${Object.values(ex).filter(Array.isArray).reduce((n, l) => n + l.length, 0)} files in apps/www/public/assets-examples`);
