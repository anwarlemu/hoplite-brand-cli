import type { Command } from 'commander';
import { adapter, paint } from '../design/adapter.js';
import { designHelp, designManifest, runDesign } from '../design/index.js';
import { cli } from '../lib/brand.js';

// `design`: make a design, revise it in plain words or exact edits, undo it, vary it, check it. The core (src/design) is
// the same in every brand's CLI; it reads its own arguments, so
// cli.ts hands them over before its parser (and its own --theme and --json) sees them; here it is only listed.

export function designCommand(program: Command) {
	program
		.command('design [args...]')
		.description('Make a design and revise it until it is right: new, revise "bigger headline, logo top right", edit, undo, redo, history, show, variants, sizes, compare, render, check; every write is checked against the brand')
		.allowUnknownOption()
		.helpOption(false)
		.addHelpText('after', () => `\n${designHelp(adapter, cli())}`)
		.action(() => undefined);
}

export function designRun(argv: string[], cwd: string, io: { out(t: string): void; err(t: string): void } = { out: (t) => void process.stdout.write(`${t}\n`), err: (t) => void process.stderr.write(`${t}\n`) }) {
	return runDesign(argv, adapter, { cwd, bin: cli(), ...io, paint });
}

export const designEntry = () => designManifest(adapter, cli());
