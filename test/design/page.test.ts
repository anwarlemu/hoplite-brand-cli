import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adapter, paint } from '../../src/design/adapter.js';
import { runDesign, validateOutline } from '../../src/design/index.js';

const ROOT = join(__dirname, '..', '..');
const OUTLINE = {
	title: 'Acme launch',
	sections: [
		{ type: 'header', copy: { action: 'Start building', 'sign-in': 'Sign in' }, items: [{ label: 'Pricing', href: '/pricing' }, { label: 'Docs' }] },
		{ type: 'hero', copy: { eyebrow: 'Launch week', title: 'A workstation for agents', lead: 'Agents run in the cloud and tell you when they need you.', primary: 'Start building', secondary: 'Read the docs' } },
		{ type: 'logos', copy: { label: 'Used at' }, items: [{ name: 'Acme' }, { name: 'Acme Labs' }] },
		{ type: 'features', copy: { title: 'How it works', lead: 'Three steps.', link: 'Read the quickstart' }, items: [{ title: 'Connect', description: 'Point it at a repository.' }, { title: 'Delegate', description: 'Hand over the backlog.' }] },
		{ type: 'testimonial', copy: { quote: 'We review pull requests instead of terminals.', role: 'Head of platform', company: 'Acme' } },
		{ type: 'pricing', copy: { title: 'Plans' }, items: [{ name: 'Free', price: '$0', description: 'One agent.', action: 'Start free', features: 'One seat | Community support' }, { name: 'Team', price: '$40', unit: 'per seat', description: 'A swarm.', action: 'Start a trial' }] },
		{ type: 'faq', copy: { title: 'Questions' }, items: [{ question: 'Is there a free plan?', answer: 'Yes, with monthly credits.' }] },
		{ type: 'stats', items: [{ value: '3x', label: 'more pull requests' }] },
		{ type: 'newsletter', copy: { title: 'Monthly notes', action: 'Subscribe' } },
		{ type: 'text', copy: { title: 'Why it matters', body: 'Agents need their own sandboxes.' } },
		{ type: 'cta', copy: { title: 'Put your agents to work.', primary: 'Start building' } },
		{ type: 'footer', copy: { tagline: 'Agents at work.', copyright: '© 2026 Acme' }, items: [{ column: 'Product', label: 'Pricing', href: '/pricing' }, { column: 'Legal', label: 'Privacy' }] },
	],
};

describe('page compose', () => {
	it('checks the outline: unknown sections, words and counts are refused', () => {
		expect(() => validateOutline(adapter, { sections: [{ type: 'carousel' }] })).toThrow(/no section "carousel"/);
		expect(() => validateOutline(adapter, { sections: [{ type: 'hero', copy: {} }] })).toThrow(/needs "title"/);
		expect(() => validateOutline(adapter, { sections: [{ type: 'hero', copy: { title: 'x', color: 'red' } }] })).toThrow(/does not take "color"/);
		expect(validateOutline(adapter, OUTLINE).sections).toHaveLength(12);
	});

	it('writes a React page that type-checks against the library with every prop given, and plain HTML with only the outline\'s words', { timeout: 180_000 }, async () => {
		const cwd = mkdtempSync(join(tmpdir(), 'page-'));
		writeFileSync(join(cwd, 'outline.json'), JSON.stringify(OUTLINE));
		const out: string[] = [];
		const code = await runDesign(['page', 'compose', 'outline.json', '-o', 'site'], adapter, { cwd, bin: 'x', out: (s) => out.push(s), err: (s) => out.push(s), paint });
		expect(code, out.join('\n')).toBe(0);
		const tsx = readFileSync(join(cwd, 'site', 'page.tsx'), 'utf8');
		const html = readFileSync(join(cwd, 'site', 'index.html'), 'utf8');
		for (const s of OUTLINE.sections) for (const v of [...Object.values(s.copy ?? {}), ...(s.items ?? []).flatMap((i) => Object.values(i))]) {
			if (v.startsWith('/')) continue;
			for (const part of v.split('|').map((x) => x.trim())) {
				expect(tsx, part).toContain(JSON.stringify(part).slice(1, -1));
				expect(html.replace(/<[^>]+>/g, ''), part).toContain(part.replace(/&/g, '&amp;'));
			}
		}
		// The blocks' own sample words never reach the page.
		for (const sample of ['Run swarms of agents', 'Everything else is in the docs.', 'Book a call', 'Yearly, save 17%', 'Four steps from your repo']) expect(tsx).not.toContain(sample);
		const dir = join(ROOT, 'registry', '.page-check');
		mkdirSync(dir, { recursive: true });
		try {
			writeFileSync(join(dir, 'page.tsx'), tsx);
			writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.registry.json', compilerOptions: { noEmit: true }, include: ['page.tsx', '../**/*.d.ts'] }));
			execFileSync(process.execPath, [join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', join(dir, 'tsconfig.json')], { stdio: 'pipe' });
		} catch (err) {
			throw new Error(String((err as { stdout?: Buffer }).stdout ?? err));
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
