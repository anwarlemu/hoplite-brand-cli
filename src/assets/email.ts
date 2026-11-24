import { brand } from '../lib/brand.js';
import { tokenColor } from './canvas.js';

// Emails as plain HTML tables with inline styles, the way mail clients need them: the brand's ground, ink and orange as
// hex (clients do not read CSS variables), the faces named with safe fallbacks, square frames and the hexagon key as a
// plain dark button (clients do not clip shapes). Only the copy passed is written; links default to "#".

type Item = Record<string, string>;
export type EmailData = Record<string, string | Item[] | undefined>;
export type EmailKind = 'newsletter' | 'announcement' | 'receipt' | 'password-reset';
export const EMAILS: Record<EmailKind, { description: string; slots: string[]; required: string[]; items?: { key: string; slots: string[]; required: string[]; count: [number, number] } }> = {
	newsletter: { description: 'A title, a line, stories with a link each, a button and a footer.', slots: ['title', 'intro', 'cta', 'cta-href', 'footer'], required: ['title'], items: { key: 'stories', slots: ['title', 'text', 'link', 'href'], required: ['title'], count: [1, 8] } },
	announcement: { description: 'One announcement: a title, the words, a button and a footer.', slots: ['title', 'body', 'cta', 'cta-href', 'footer'], required: ['title', 'body'] },
	receipt: { description: 'A receipt: a title, lines with amounts, the total, a note and a footer.', slots: ['title', 'total', 'total-label', 'note', 'footer'], required: ['title', 'total'], items: { key: 'lines', slots: ['item', 'amount'], required: ['item', 'amount'], count: [1, 30] } },
	'password-reset': { description: 'A password reset: a title, the words, the button with its link, a note and a footer.', slots: ['title', 'body', 'cta', 'cta-href', 'note', 'footer'], required: ['title', 'body', 'cta', 'cta-href'] },
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Checks the data against what the kind takes: known words, needed words, item counts. */
export function checkEmail(kind: EmailKind, d: EmailData) {
	const def = EMAILS[kind];
	for (const k of Object.keys(d)) if (!def.slots.includes(k) && k !== def.items?.key && k !== 'logo-url') throw new Error(`${/^[aeiou]/.test(kind) ? "An" : "A"} ${kind} email does not take "${k}". It takes ${[...def.slots, ...(def.items ? [def.items.key] : []), 'logo-url'].join(', ')}.`);
	for (const r of def.required) if (typeof d[r] !== 'string' || !(d[r] as string).trim()) throw new Error(`${/^[aeiou]/.test(kind) ? "An" : "A"} ${kind} email needs "${r}". Nothing is made up for it.`);
	if (def.items) {
		const items = (d[def.items.key] as Item[] | undefined) ?? [];
		if (!Array.isArray(items) || items.length < def.items.count[0] || items.length > def.items.count[1]) throw new Error(`${/^[aeiou]/.test(kind) ? "An" : "A"} ${kind} email takes ${def.items.count[0]} to ${def.items.count[1]} ${def.items.key}.`);
		items.forEach((it, i) => {
			for (const k of Object.keys(it)) if (!def.items!.slots.includes(k)) throw new Error(`${def.items!.key} ${i + 1}: "${k}" is not one of ${def.items!.slots.join(', ')}.`);
			for (const r of def.items!.required) if (!it[r]?.trim()) throw new Error(`${def.items!.key} ${i + 1} needs "${r}".`);
		});
	}
}

export function writeEmail(kind: EmailKind, d: EmailData): string {
	checkEmail(kind, d);
	const c = { ground: tokenColor('ground'), ink: tokenColor('ink'), muted: tokenColor('text-muted'), orange: tokenColor('orange'), line: '#D6D6D4' };
	const display = "'Chakra Petch', 'Helvetica Neue', Arial, sans-serif";
	const sans = "'Satoshi', 'Helvetica Neue', Arial, sans-serif";
	const mono = "'Kode Mono', 'Courier New', monospace";
	const s = (k: string) => (typeof d[k] === 'string' ? (d[k] as string) : undefined);
	const p = (t?: string, color = c.ink, size = 16) => (t ? `<p style="margin:0 0 16px;font-family:${sans};font-size:${size}px;line-height:1.5;color:${color};">${esc(t)}</p>` : '');
	const h = (t: string, size = 32) => `<h1 style="margin:0 0 16px;font-family:${display};font-weight:300;font-size:${size}px;line-height:1.2;color:${c.ink};">${esc(t)}</h1>`;
	const button = (label?: string, href?: string) => (label ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="background:${c.ink};padding:12px 24px;"><a href="${esc(href?.trim() || '#')}" style="font-family:${sans};font-size:14px;font-weight:500;color:${c.ground};text-decoration:none;">${esc(label)}</a></td></tr></table>` : '');
	const rows: string[] = [];
	rows.push(h(s('title')!));
	switch (kind) {
		case 'newsletter':
			rows.push(p(s('intro'), c.muted));
			for (const it of (d.stories as Item[]) ?? []) rows.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${c.line};"><tr><td style="padding:20px 0;"><h2 style="margin:0 0 8px;font-family:${display};font-weight:300;font-size:20px;color:${c.ink};">${esc(it.title!)}</h2>${p(it.text, c.muted, 15)}${it.link ? `<a href="${esc(it.href?.trim() || '#')}" style="font-family:${sans};font-size:14px;font-weight:500;color:${c.ink};">${esc(it.link)}</a>` : ''}</td></tr></table>`);
			rows.push(button(s('cta'), s('cta-href')));
			break;
		case 'announcement':
		case 'password-reset':
			rows.push(p(s('body')));
			rows.push(button(s('cta'), s('cta-href')));
			rows.push(p(s('note'), c.muted, 13));
			break;
		case 'receipt':
			rows.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${((d.lines as Item[]) ?? []).map((l) => `<tr><td style="padding:10px 0;border-top:1px solid ${c.line};font-family:${sans};font-size:15px;color:${c.ink};">${esc(l.item!)}</td><td align="right" style="padding:10px 0;border-top:1px solid ${c.line};font-family:${mono};font-size:14px;color:${c.ink};">${esc(l.amount!)}</td></tr>`).join('')}<tr><td style="padding:12px 0;border-top:1px solid ${c.ink};font-family:${mono};font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${c.muted};">${esc(s('total-label') ?? '')}</td><td align="right" style="padding:12px 0;border-top:1px solid ${c.ink};font-family:${display};font-size:20px;color:${c.ink};">${esc(s('total')!)}</td></tr></table>`);
			rows.push(p(s('note'), c.muted, 13));
			break;
	}
	const logo = s('logo-url') ? `<img src="${esc(s('logo-url')!)}" alt="${esc(brand().name)}" height="24" style="display:block;border:0;">` : `<span style="font-family:${display};font-size:20px;color:${c.ink};">${esc(brand().name)}</span>`;
	const footer = s('footer') ? `<p style="margin:0;font-family:${mono};font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${c.muted};">${esc(s('footer')!)}</p>` : '';
	return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(s('title')!)}</title></head>
<body style="margin:0;padding:0;background:${c.ground};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.ground};"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
<tr><td style="padding:0 0 24px;border-bottom:1px dashed ${c.line};">${logo}</td></tr>
<tr><td style="padding:32px 0;">${rows.join('\n')}</td></tr>
${footer ? `<tr><td style="padding:24px 0;border-top:1px dashed ${c.line};">${footer}</td></tr>` : ''}
</table></td></tr></table>
</body></html>
`;
}
