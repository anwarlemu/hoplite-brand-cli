import type { Command, Option } from 'commander';
import { deckCatalog } from '../assets/deck.js';
import { imageCatalog } from '../assets/image.js';
import { merchCatalog } from '../assets/merch.js';
import { videoCatalog } from '../assets/video.js';
import { lockupNames, logoDoc } from '../assets/logo.js';
import { brand, cli } from '../lib/brand.js';
import { illustrateNames } from './illustrate.js';
import { designEntry } from './design.js';
import { emit } from '../lib/output.js';
import { COMPOSED } from '../assets/slides.js';
import { MOTION } from '../assets/motion.js';
import { STARTERS } from '../assets/starters.js';
import { BLOCKS } from '../assets/blocks.js';
import { SECTIONS } from '../assets/page.js';
import { EMAILS } from '../assets/email.js';
import { helpRow } from '../lib/help-row.js';
import { loadIndex } from '../library/registry.js';
import { manifestParts } from '../lib/manifest-parts.js';

// `manifest` (alias `describe`): the one document an agent reads first. It names every command with its flags (read
// from the command definitions, so it cannot drift), every asset template, size, palette, slide, loop and merch item,
// and the components. Commands reject names that are not in it and suggest the closest.

const flagOf = (o: Option) => o.long?.replace(/^--/, '') ?? o.short?.replace(/^-/, '') ?? o.flags;

export function commandsOf(program: Command) {
	return program.commands.map((c) => ({
		name: c.name(),
		aliases: c.aliases(),
		usage: `${cli()} ${c.name()}${c.usage() ? ` ${c.usage()}` : ''}`,
		summary: c.description(),
		flags: c.options.map(flagOf).filter((f, i, all) => all.indexOf(f) === i),
	}));
}

/** "I need X" to the command that makes it: the decision table the agent guide repeats. */
export const NEED: [string, string][] = [
	['A post, link preview, banner, header, thumbnail, pin or story', 'image <template> --size <platform> (several: --size og,story; every size: --size all)'],
	['To change it until the person is happy', 'design new <template> ..., then design revise <file> "..." or design edit; undo, variants, sizes'],
	['A layout no template has', 'design new compose --size <id>, then design compose add <file> <block> ... (blocks: headline, body, badge, logo, picture, art, rules, card, stat, quote, list, button, search, chart, table, code, divider)'],
	['A card (quote, stat, customer story, launch, changelog, feature, comparison, pricing, event, hiring, screenshot, before and after, chart, flow)', 'starter <name> --set block.slot="..." (starter --list)'],
	['A document (one-pager, case study, report cover, letterhead, business card, email header or signature, name tag, certificate)', 'starter <name> --set ... ; PDF with --format pdf'],
	['An ad (Google display sizes)', 'starter ad-medium-rectangle | ad-large-rectangle | ad-leaderboard | ad-half-page | ad-mobile-banner | ad-skyscraper | ad-billboard'],
	['A carousel', 'image --carousel slides.json'],
	['Slides', 'deck --input deck.json (cover, section, statement, bullets, stat, quote, image, end, agenda, timeline, team, chart, comparison, image-grid, qa)'],
	['Motion', 'video <globe|cube|horizon|banner|partner|loader|logo|stat|lower-third> --format mp4,webm,gif'],
	['Favicons and app icons', 'icons'],
	['A profile picture', 'image logo --size avatar'],
	['A video-call background or a wallpaper', 'starter meeting-background | desktop-wallpaper | phone-wallpaper'],
	['A brand drawing on its own', 'illustrate <globe|dome|cube|node|loader>'],
	['Print', 'merch <item> (posters, tees, hoodie, tote, mug, cap, stickers, notebook, lanyard, socks)'],
	['An email', 'email <newsletter|announcement|receipt|password-reset> --input words.json'],
	['A web page', 'design page compose outline.json (React and plain HTML), or add <blocks> from the library'],
	['A component', 'list, view <name>, add <names>'],
];

export async function manifest(program: Command) {
	let components: { name: string; type?: string; description?: string }[] = [];
	try {
		components = ((await loadIndex()) as { name: string; type?: string; description?: string }[]).map((i) => ({ name: i.name, type: i.type, description: i.description }));
	} catch {
		// The registry is built separately; without it the manifest still lists the commands and assets.
	}
	const b = brand();
	// Commands that keep their entry as data (brand/manifest.d: illustrate, figma) add their subcommands and names.
	const parts = manifestParts();
	const commands = commandsOf(program).map((c) => {
		const own = parts.filter((p) => p.name === c.name || p.name.startsWith(`${c.name} `));
		return own.length ? { ...c, entries: own } : c;
	});
	return {
		schemaVersion: 1,
		name: b.name,
		bin: b.bin,
		run: cli(),
		entry: 'manifest',
		alias: 'describe',
		validation: 'Every command checks its inputs against this document. An unknown command, flag, template, size, theme, slide type, video, item, variant or subject exits 1 and names the closest match and what is allowed. The CLI does not substitute a nearby value.',
		commands,
		commonFlags: ['cwd', 'json', 'help'],
		design: designEntry(),
		assets: {
			image: imageCatalog(),
			deck: { ...deckCatalog(), composed: COMPOSED },
			video: { ...videoCatalog(), pieces: MOTION },
			starters: STARTERS.map((x) => ({ id: x.id, group: x.group, size: x.size === 'custom' ? `${x.width}x${x.height}` : x.size, description: x.description, blocks: x.blocks.map(([type, , id]) => ({ id: id ?? type, type })) })),
			blocks: BLOCKS,
			pageSections: SECTIONS,
			emails: EMAILS,
			icons: 'icons writes favicon.ico, 16 to 512 PNGs, apple-touch, maskable, SVG and the web manifest from brand/logo/icon.svg.',
			merch: merchCatalog(),
			illustrate: illustrateNames(),
			lockups: lockupNames().map((id) => ({ id, ...logoDoc().lockups[id] })),
			logoRules: `${logoDoc().rules} Only brand/assets/logo.json draws the logo.`,
			module: 'The renderer is importable from the package: dist/assets/index.js (the brand drawings, text layout, logo, PNG, SVG and PDF output).',
		},
		rules: ['brand/illustration.md', 'brand/principles.md', 'brand/assets/image.json notes'],
		components,
		need: NEED,
		resources: { guide: `${cli()} guide`, docs: b.registryUrl, index: `${b.registryUrl}/r/index.json` },
	};
}

export function manifestCommand(program: Command) {
	program
		.command('manifest')
		.alias('describe')
		.description('Every command, flag, asset template, size, theme, slide, video, merch item, subject, lockup and component in one document (start here; pass --json)')
		.option('--json', 'JSON output')
		.action(async (_o, cmd: Command) => {
			const opts = cmd.optsWithGlobals() as { json?: boolean };
			const doc = await manifest(program);
			emit(opts, doc, () => [
				`${doc.name} (${doc.run}). Agents: ${doc.run} manifest --json`,
				'',
				'Commands',
				...doc.commands.map((c) => helpRow(c.name, c.summary, 14)),
				'',
				`Image templates: ${doc.assets.image.templates.map((t) => t.id).join(', ')}`,
				`Image sizes: ${doc.assets.image.sizes.map((s) => (s.width ? `${s.id} ${s.width}x${s.height}` : s.id)).join(', ')}`,
				`Themes: ${doc.assets.image.themes.map((t) => t.id).join(', ')}. Lockups: ${doc.assets.lockups.map((l) => l.id).join(', ')}`,
				`Deck slides: ${doc.assets.deck.slides.map((s) => s.id).join(', ')}`,
				`Video: ${doc.assets.video.templates.map((t) => t.id).join(', ')} at ${doc.assets.video.sizes.map((s) => s.id).join(', ')}`,
				`Illustrate: ${Object.keys(doc.assets.illustrate.subjects).join(', ')}`,
				`Merch: ${doc.assets.merch.items.map((i) => `${i.id} ${i.trim.width}x${i.trim.height} in`).join(', ')}`,
				'',
				`Components: ${doc.components.length} (${doc.run} search, ${doc.run} view <name>)`,
			].join('\n'));
		});
}
