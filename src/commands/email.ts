import { resolve } from 'node:path';
import type { Command } from 'commander';
import { EMAILS, writeEmail, type EmailKind } from '../assets/email.js';
import { display, pick, write } from '../assets/io.js';
import { cli } from '../lib/brand.js';
import { emit } from '../lib/output.js';
import { readJson } from './image.js';

// `email`: newsletter, announcement, receipt and password-reset emails as plain HTML tables that survive mail clients.

export function emailCommand(program: Command) {
	program
		.command('email [kind]')
		.description('Emails as plain HTML tables that survive mail clients: newsletter, announcement, receipt, password-reset (only the words you pass)')
		.option('-i, --input <file>', 'the words as JSON: { "title": "...", "body": "...", "stories": [...] }')
		.option('-o, --out <file>', 'the HTML file (default <kind>.html)')
		.option('--list', 'every kind with what it takes')
		.option('--json', 'JSON output')
		.action((kind: string | undefined, _o, cmd: Command) => {
			const o = cmd.optsWithGlobals() as { input?: string; out?: string; list?: boolean; json?: boolean };
			if (o.list || !kind) {
				if (!kind && !o.list) throw new Error(`Name an email: ${cli()} email announcement --input words.json (one of ${Object.keys(EMAILS).join(', ')}).`);
				emit(o, { emails: EMAILS }, () => Object.entries(EMAILS).map(([k, v]) => `${k.padEnd(15)} ${v.description} Takes ${v.slots.map((s) => (v.required.includes(s) ? `${s} (needed)` : s)).join(', ')}${v.items ? `, ${v.items.key}: [${v.items.slots.join(', ')}]` : ''}.`).join('\n'));
				return;
			}
			const k = pick('email', kind, Object.keys(EMAILS)) as EmailKind;
			if (!o.input) throw new Error(`Pass the words: ${cli()} email ${k} --input words.json (${cli()} email --list says what it takes).`);
			const cwd = process.cwd();
			const html = writeEmail(k, readJson(resolve(cwd, o.input), o.input) as never);
			const path = resolve(cwd, o.out ?? `${k}.html`);
			write(path, html);
			emit(o, { files: [display(cwd, path)] }, () => display(cwd, path));
		});
}
