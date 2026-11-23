import { join } from 'node:path';
import { renderSlide } from '../../src/assets/deck.js';
import { designOf, renderDesign } from '../../src/assets/image.js';
import { adapter, paint } from '../../src/design/adapter.js';
import { designConformance } from './conformance.js';

// The shared conformance suite over this brand's adapter: every template at every size, every theme, every layer edit,
// nothing invented, byte identity with the plain commands, and a whole session.
designConformance(adapter, {
	paint,
	picture: join(__dirname, '../../brand/reference/site-home-desktop.jpg'),
	timeout: 240_000,
	async plain(doc) {
		if (doc.kind === 'image' && doc.template !== 'partner-logo') return renderDesign(designOf({ template: doc.template, size: doc.size.id, set: { ...doc.copy, theme: doc.theme } })).png;
		if (doc.kind === 'slide') return renderSlide({ type: doc.template.replace('slide-', ''), ...doc.copy }).png;
		return undefined;
	},
});
