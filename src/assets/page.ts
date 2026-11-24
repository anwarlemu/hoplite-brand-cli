import { readFileSync } from 'node:fs';
import type { Outline, SectionInfo } from '../design/index.js';
import { brand } from '../lib/brand.js';
import { pkgPath } from '../lib/paths.js';

// Pages from the library's own sections, for `design page compose`: an outline (checked by the core) becomes a React
// page that imports the installed blocks (`add` them first) with every prop given, so no sample words of a block's own
// defaults reach the page, and a plain HTML page that needs only the brand stylesheet. Links default to "#".

const ITEM = { count: [1, 12] as [number, number] };
export const SECTIONS: SectionInfo[] = [
	{ type: 'header', description: 'The site header: the lockup, links and the ink hexagon key.', copy: [{ id: 'action' }, { id: 'action-href' }, { id: 'sign-in' }, { id: 'sign-in-href' }], items: { count: [0, 7], copy: [{ id: 'label', required: true }, { id: 'href' }] } },
	{ type: 'hero', description: 'The first section: an eyebrow, the title in light Chakra Petch, a lead and two keys.', copy: [{ id: 'eyebrow' }, { id: 'title', required: true }, { id: 'lead' }, { id: 'primary' }, { id: 'primary-href' }, { id: 'secondary' }, { id: 'secondary-href' }] },
	{ type: 'text', description: 'A section heading with a paragraph.', copy: [{ id: 'title', required: true }, { id: 'body' }] },
	{ type: 'logos', description: 'A label over a row of names (use Acme, never a real company).', copy: [{ id: 'label' }], items: { count: [1, 8], copy: [{ id: 'name', required: true }] } },
	{ type: 'features', description: 'Numbered steps or features, each in a frame of corner ticks.', copy: [{ id: 'title' }, { id: 'lead' }, { id: 'link' }, { id: 'link-href' }], items: { count: [1, 8], copy: [{ id: 'title', required: true }, { id: 'description', required: true }] } },
	{ type: 'testimonial', description: 'One quote with a role at a company (Acme), inside corner ticks.', copy: [{ id: 'quote', required: true }, { id: 'role', required: true }, { id: 'company', required: true }] },
	{ type: 'pricing', description: 'Plans side by side: a name, a price, a line, the key and what is included.', copy: [{ id: 'title' }, { id: 'lead' }], items: { count: [1, 4], copy: [{ id: 'name', required: true }, { id: 'price', required: true }, { id: 'unit' }, { id: 'description', required: true }, { id: 'action', required: true }, { id: 'action-href' }, { id: 'features' }] } },
	{ type: 'stats', description: 'A row of figures, each over a mono label (your own figures).', copy: [{ id: 'title' }], items: { count: [1, 3], copy: [{ id: 'value', required: true }, { id: 'label', required: true }] } },
	{ type: 'newsletter', description: 'The newsletter band: heading, lead, the email field and the key.', copy: [{ id: 'title', required: true }, { id: 'lead' }, { id: 'action', required: true }, { id: 'note' }] },
	{ type: 'faq', description: 'Questions and answers in ruled rows.', copy: [{ id: 'title' }, { id: 'lead' }], items: { ...ITEM, count: [1, 20], copy: [{ id: 'question', required: true }, { id: 'answer', required: true }] } },
	{ type: 'cta', description: 'The closing call to action inside corner ticks.', copy: [{ id: 'title', required: true }, { id: 'lead' }, { id: 'primary' }, { id: 'primary-href' }, { id: 'secondary' }, { id: 'secondary-href' }] },
	{ type: 'footer', description: 'The footer: the lockup and a line, columns of links, the copyright.', copy: [{ id: 'tagline' }, { id: 'copyright' }], items: { count: [0, 24], copy: [{ id: 'column', required: true }, { id: 'label', required: true }, { id: 'href' }] } },
];

type Section = Outline['sections'][number];
const js = (s: string) => JSON.stringify(s);
const jsx = (s?: string) => (s ? `{${js(s)}}` : '{null}');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const href = (v?: string) => v?.trim() || '#';
const list = (v?: string) => (v ? v.split('|').map((x) => x.trim()).filter(Boolean) : []);
const link = (label?: string, to?: string) => (label ? `{${JSON.stringify({ label, href: href(to) })}}` : '{null}');

/** The page as React: one file that imports the library's installed blocks. */
function react(o: Outline): Record<string, string> {
	const imports = new Map<string, string>();
	const use = (file: string, name: string) => imports.set(name, file);
	const parts: string[] = [];
	for (const s of o.sections as Section[]) {
		const c = s.copy ?? {};
		const items = s.items ?? [];
		switch (s.type) {
			case 'header':
				use('@/components/blocks/site-header', 'SiteHeader');
				parts.push(`<SiteHeader links={${JSON.stringify(items.map((i) => ({ label: i.label, href: href(i.href) })))}} signIn=${link(c['sign-in'], c['sign-in-href'])} action=${link(c.action, c['action-href'])} />`);
				break;
			case 'hero':
				use('@/components/blocks/hero', 'Hero');
				parts.push(`<Hero${c.eyebrow ? ` eyebrow=${jsx(c.eyebrow)}` : ''} title=${jsx(c.title)} lead=${jsx(c.lead)} primary=${link(c.primary, c['primary-href'])} secondary=${link(c.secondary, c['secondary-href'])} />`);
				break;
			case 'text':
				parts.push(`<section className="mx-auto grid w-full max-w-320 gap-4 py-20"><h2 className="m-0 font-display text-h2 font-light text-fg">${jsx(c.title)}</h2>${c.body ? `<p className="m-0 max-w-150 text-body-lg font-light text-fg-secondary">${jsx(c.body)}</p>` : ''}</section>`);
				break;
			case 'logos':
				use('@/components/blocks/logos-strip', 'LogosStrip');
				parts.push(`<LogosStrip label=${js(c.label ?? '')} logos={${JSON.stringify(items.map((i) => ({ name: i.name })))}} />`);
				break;
			case 'features':
				use('@/components/blocks/feature-grid', 'FeatureGrid');
				parts.push(`<FeatureGrid title=${jsx(c.title)} lead=${jsx(c.lead)} link=${link(c.link, c['link-href'])} features={${JSON.stringify(items.map((i) => ({ title: i.title, description: i.description })))}} />`);
				break;
			case 'testimonial':
				use('@/components/blocks/testimonial', 'Testimonial');
				parts.push(`<Testimonial quote=${jsx(c.quote)} role=${js(c.role!)} company=${js(c.company!)} />`);
				break;
			case 'pricing':
				use('@/components/blocks/pricing-table', 'PricingTable');
				parts.push(`<PricingTable title=${jsx(c.title)} lead=${jsx(c.lead)} yearlyLabel="" plans={${JSON.stringify(items.map((i, n) => ({ name: i.name, price: i.price, ...(i.unit ? { unit: i.unit } : {}), description: i.description, action: { label: i.action, href: href(i['action-href']), primary: n === Math.min(1, items.length - 1) }, ...(i.features ? { features: list(i.features) } : {}) })))}} />`);
				break;
			case 'stats':
				use('@/components/blocks/stats', 'Stats');
				parts.push(`<Stats${c.title ? ` title=${jsx(c.title)}` : ''} stats={${JSON.stringify(items.map((i) => ({ value: i.value, label: i.label })))}} />`);
				break;
			case 'newsletter':
				use('@/components/blocks/newsletter', 'Newsletter');
				parts.push(`<Newsletter title=${jsx(c.title)} lead=${jsx(c.lead)} action=${js(c.action!)}${c.note ? ` note=${jsx(c.note)}` : ''} />`);
				break;
			case 'faq':
				use('@/components/blocks/faq', 'Faq');
				parts.push(`<Faq title=${jsx(c.title)} lead=${jsx(c.lead)} questions={${JSON.stringify(items.map((i) => ({ question: i.question, answer: i.answer })))}} />`);
				break;
			case 'cta':
				use('@/components/blocks/cta', 'Cta');
				parts.push(`<Cta title=${jsx(c.title)} lead=${jsx(c.lead)} primary=${link(c.primary, c['primary-href'])} secondary=${link(c.secondary, c['secondary-href'])} />`);
				break;
			case 'footer': {
				use('@/components/blocks/footer', 'Footer');
				const cols: { title: string; links: { label: string; href: string }[] }[] = [];
				for (const i of items) {
					const col = cols.find((x) => x.title === i.column) ?? (cols.push({ title: i.column!, links: [] }), cols.at(-1)!);
					col.links.push({ label: i.label!, href: href(i.href) });
				}
				parts.push(`<Footer tagline=${js(c.tagline ?? '')} copyright=${js(c.copyright ?? '')} columns={${JSON.stringify(cols)}} />`);
				break;
			}
		}
	}
	const head = [...imports].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, file]) => `import { ${name} } from "${file}";`).join('\n');
	const body = `${head}\n\n// Written by \`design page compose\`${o.title ? ` for "${o.title.replace(/"/g, "'")}"` : ''}. Install the blocks it imports with \`add\` first.\nexport default function Page() {\n  return (\n    <main>\n${parts.map((p) => `      ${p}`).join('\n')}\n    </main>\n  );\n}\n`;
	return { 'page.tsx': body };
}

/** The page as plain HTML: semantic markup the brand stylesheet styles, nothing else to install. */
function html(o: Outline): Record<string, string> {
	const css = readFileSync(pkgPath('build', 'site.css'), 'utf8');
	const out: string[] = [];
	const key = (label?: string, to?: string, cls = 'ds-key') => (label ? `<a class="${cls}" href="${esc(href(to))}">${esc(label)}</a>` : '');
	const lockup = `<a class="ds-lockup" href="/">${esc(brand().name)}</a>`;
	for (const s of o.sections as Section[]) {
		const c = s.copy ?? {};
		const items = s.items ?? [];
		switch (s.type) {
			case 'header':
				out.push(`<header class="ds-head">${lockup}<nav>${items.map((i) => key(i.label, i.href, 'ds-nav')).join('')}</nav><div class="ds-actions">${key(c['sign-in'], c['sign-in-href'], 'ds-nav')}${key(c.action, c['action-href'])}</div></header>`);
				break;
			case 'hero':
				out.push(`<section class="ds-hero">${c.eyebrow ? `<p class="ds-label">${esc(c.eyebrow)}</p>` : ''}<h1>${esc(c.title!)}</h1>${c.lead ? `<p class="ds-lead">${esc(c.lead)}</p>` : ''}<div class="ds-actions">${key(c.primary, c['primary-href'])}${key(c.secondary, c['secondary-href'], 'ds-key ds-key-outline')}</div></section>`);
				break;
			case 'text':
				out.push(`<section><h2>${esc(c.title!)}</h2>${c.body ? `<p class="ds-lead">${esc(c.body)}</p>` : ''}</section>`);
				break;
			case 'logos':
				out.push(`<section class="ds-logos">${c.label ? `<p class="ds-label">${esc(c.label)}</p>` : ''}<ul>${items.map((i) => `<li>${esc(i.name!)}</li>`).join('')}</ul></section>`);
				break;
			case 'features':
				out.push(`<section>${c.title ? `<h2>${esc(c.title)}</h2>` : ''}${c.lead ? `<p class="ds-lead">${esc(c.lead)}</p>` : ''}<ol class="ds-grid">${items.map((i, n) => `<li class="ds-frame"><p class="ds-label">${String(n + 1).padStart(2, '0')}</p><h3>${esc(i.title!)}</h3><p>${esc(i.description!)}</p></li>`).join('')}</ol>${key(c.link, c['link-href'], 'ds-text-link')}</section>`);
				break;
			case 'testimonial':
				out.push(`<section><figure class="ds-frame"><blockquote>${esc(c.quote!)}</blockquote><figcaption class="ds-label">${esc(c.role!)}, ${esc(c.company!)}</figcaption></figure></section>`);
				break;
			case 'pricing':
				out.push(`<section>${c.title ? `<h2>${esc(c.title)}</h2>` : ''}${c.lead ? `<p class="ds-lead">${esc(c.lead)}</p>` : ''}<div class="ds-grid">${items.map((i) => `<article class="ds-frame"><h3>${esc(i.name!)}</h3><p class="ds-price">${esc(i.price!)}${i.unit ? ` <span class="ds-label">${esc(i.unit)}</span>` : ''}</p><p>${esc(i.description!)}</p>${key(i.action, i['action-href'])}${list(i.features).length ? `<ul>${list(i.features).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}</article>`).join('')}</div></section>`);
				break;
			case 'stats':
				out.push(`<section>${c.title ? `<h2>${esc(c.title)}</h2>` : ''}<dl class="ds-grid">${items.map((i) => `<div><dd class="ds-price">${esc(i.value!)}</dd><dt class="ds-label">${esc(i.label!)}</dt></div>`).join('')}</dl></section>`);
				break;
			case 'newsletter':
				out.push(`<section><div class="ds-frame"><h2>${esc(c.title!)}</h2>${c.lead ? `<p class="ds-lead">${esc(c.lead)}</p>` : ''}<form class="ds-actions"><label class="ds-label" for="email">Email</label><input id="email" type="email" name="email" required style="height:2.5rem;border:1px solid var(--ds-color-border-field);background:transparent;padding:0 .75rem"><button class="ds-key" type="submit">${esc(c.action!)}</button></form>${c.note ? `<p class="ds-label">${esc(c.note)}</p>` : ''}</div></section>`);
				break;
			case 'faq':
				out.push(`<section>${c.title ? `<h2>${esc(c.title)}</h2>` : ''}${c.lead ? `<p class="ds-lead">${esc(c.lead)}</p>` : ''}${items.map((i) => `<details><summary>${esc(i.question!)}</summary><p>${esc(i.answer!)}</p></details>`).join('')}</section>`);
				break;
			case 'cta':
				out.push(`<section><div class="ds-frame ds-cta"><h2>${esc(c.title!)}</h2>${c.lead ? `<p class="ds-lead">${esc(c.lead)}</p>` : ''}<div class="ds-actions">${key(c.primary, c['primary-href'])}${key(c.secondary, c['secondary-href'], 'ds-key ds-key-outline')}</div></div></section>`);
				break;
			case 'footer': {
				const cols = [...new Set(items.map((i) => i.column!))];
				out.push(`<footer class="ds-foot"><div>${lockup}${c.tagline ? `<p>${esc(c.tagline)}</p>` : ''}</div><nav>${cols.map((col) => `<div><p class="ds-label">${esc(col)}</p><ul>${items.filter((i) => i.column === col).map((i) => `<li>${key(i.label, i.href, 'ds-nav')}</li>`).join('')}</ul></div>`).join('')}</nav>${c.copyright ? `<p class="ds-label">${esc(c.copyright)}</p>` : ''}</footer>`);
				break;
			}
		}
	}
	const title = esc(o.title ?? brand().name);
	return { 'index.html': `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${title}</title>\n<style>\n${css}\n${PAGE_CSS}</style>\n</head>\n<body>\n<main>\n${out.join('\n')}\n</main>\n</body>\n</html>\n` };
}

/** The layout a plain page needs beyond the brand stylesheet, in tokens only: a column, ruled sections, hexagon keys
 * (the site's clip shape), frames with corner ticks, and colors that change on hover in the fast step. */
const PAGE_CSS = `body{margin:0;background:var(--ds-color-ground);color:var(--ds-color-text-default);font-family:var(--ds-font-sans)}
main{max-width:80rem;margin:0 auto;padding:0 var(--ds-space-6)}
section,header,footer{padding:var(--ds-space-20) 0;border-bottom:1px solid var(--ds-color-border-subtle)}
header,footer{display:flex;flex-wrap:wrap;gap:var(--ds-space-6);align-items:center;justify-content:space-between;padding:var(--ds-space-4) 0}
h1,h2,h3{font-family:var(--ds-font-display);font-weight:var(--ds-font-weight-light);margin:0 0 var(--ds-space-4)}
h1{font-size:var(--ds-text-display)}h2{font-size:var(--ds-text-h2)}h3{font-size:var(--ds-text-h5)}
nav,.ds-actions{display:flex;flex-wrap:wrap;gap:var(--ds-space-4);align-items:center}
.ds-lockup{font-family:var(--ds-font-display);font-size:var(--ds-text-h5);color:var(--ds-color-ink);text-decoration:none}
.ds-label{font-family:var(--ds-font-mono);font-size:var(--ds-text-caption);text-transform:uppercase;letter-spacing:.08em;color:var(--ds-color-text-label)}
.ds-lead{font-size:var(--ds-text-body-lg);font-weight:var(--ds-font-weight-light);color:var(--ds-color-text-secondary);max-width:37.5rem}
.ds-nav{color:var(--ds-color-text-nav);text-decoration:none;font-size:var(--ds-text-body-sm);transition:color 120ms ease-out}.ds-nav:hover{color:var(--ds-color-ink)}
.ds-key{display:inline-flex;align-items:center;height:2.5rem;padding:0 var(--ds-space-6);background:var(--ds-color-action-primary);color:var(--ds-color-action-primary-fg);font-size:var(--ds-text-body-sm);font-weight:var(--ds-font-weight-medium);text-decoration:none;clip-path:polygon(.75rem 0,calc(100% - .75rem) 0,100% 50%,calc(100% - .75rem) 100%,.75rem 100%,0 50%);transition:background-color 120ms ease-out}
.ds-key:hover{background:var(--ds-color-action-primary-hover)}
.ds-key-outline{background:var(--ds-color-bg-subtle);color:var(--ds-color-ink)}.ds-key-outline:hover{background:var(--ds-color-bg-subtle-hover)}
.ds-text-link{color:var(--ds-color-ink);font-weight:var(--ds-font-weight-medium)}
.ds-frame{position:relative;padding:var(--ds-space-8);list-style:none;background:linear-gradient(var(--ds-color-text-faint),var(--ds-color-text-faint)) top left/1rem 1px no-repeat,linear-gradient(var(--ds-color-text-faint),var(--ds-color-text-faint)) top left/1px 1rem no-repeat,linear-gradient(var(--ds-color-text-faint),var(--ds-color-text-faint)) bottom right/1rem 1px no-repeat,linear-gradient(var(--ds-color-text-faint),var(--ds-color-text-faint)) bottom right/1px 1rem no-repeat}
.ds-grid{display:grid;gap:var(--ds-space-6);grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));padding:0;margin:var(--ds-space-8) 0 0}
.ds-logos ul{display:flex;flex-wrap:wrap;gap:var(--ds-space-10);padding:0;list-style:none;font-family:var(--ds-font-display);font-size:var(--ds-text-h5);color:var(--ds-color-text-muted)}
.ds-price{font-family:var(--ds-font-display);font-size:var(--ds-text-h3)}
details{border-top:1px solid var(--ds-color-border-subtle);padding:var(--ds-space-4) 0}summary{cursor:pointer;font-size:var(--ds-text-body-lg)}
blockquote{margin:0 0 var(--ds-space-6);font-family:var(--ds-font-display);font-weight:var(--ds-font-weight-light);font-size:var(--ds-text-h3)}
footer nav{gap:var(--ds-space-10);align-items:flex-start}footer ul{list-style:none;padding:0;margin:0;display:grid;gap:var(--ds-space-2)}
@media (prefers-reduced-motion:reduce){.ds-key,.ds-nav{transition:none}}
`;

export async function writePage(o: Outline, flavor: string): Promise<Record<string, string>> {
	return flavor === 'react' ? react(o) : html(o);
}
