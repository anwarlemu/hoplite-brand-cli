import type { Design, DrawnLayer } from '../assets/og.js';
import { frameOf } from '../assets/og.js';
import { adapter } from './adapter.js';
import { checkDesign, checkText, errorsOf } from './check.js';
import type { DesignDoc } from './types.js';

// The plain commands (image, deck) keep the rules `design` keeps: what they drew is checked before it is written.

/** Throws when a drawn image or slide breaks a rule; `template` is its name in the design adapter. */
export function checkPlain(template: string, d: Design, layers: DrawnLayer[], copy: Record<string, string>, png?: Uint8Array) {
	const info = adapter.templates().find((t) => t.id === template)!;
	const { w, h } = frameOf(d);
	const size = info.kind === 'slide' ? 'slide' : d.size;
	const doc: DesignDoc = { version: 1, brand: adapter.brand, kind: info.kind, template, size: { id: size, width: w, height: h }, theme: d.theme, copy, images: {}, options: {}, layers: d.edits, history: [], future: [] };
	const findings = errorsOf(checkDesign({ doc, info, layers, adapter, png }));
	if (findings.length) throw new Error(`${d.template}${d.size === 'custom' ? '' : ` at ${d.size}`} breaks a rule, so nothing was written.\n${checkText(findings).replace(/ \(--allow [\w-]+ accepts it\)/g, '')}`);
}
