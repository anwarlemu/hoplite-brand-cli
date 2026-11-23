// The asset renderer as a module, for scripts:
//
//   import { designOf, renderDesign, surface, drawGlobe, toPng } from '<package>/dist/assets/index.js';
//   const r = renderDesign(designOf({ template: 'globe', size: 'square', set: { headline: '...' } }), {}, { png: true });
//
// Everything brand-specific comes from brand/ (tokens, fonts, assets/*.json); nothing here names the brand.

export { brandFonts, pixelsOf, scratch, surface, toPng, toSvg, tokenAlpha, tokenColor, type Ctx, type Fonts, type Surface } from './canvas.js';
export { drawCorners, drawCube, drawGlobe, drawGrain, drawLoader, drawBar, drawFade, drawNode, drawRules, hexPill, mulberry, type Motion, type Rect } from './scene.js';
export { assertCovered, drawLaid, fit, lay, plain, setFont, type Laid, type TextStyle } from './text.js';
export { drawLogo, drawMark, drawWordmark, lockupNames, logoRatio, markRatio } from './logo.js';
export { pictureFrom, readPicture, type Picture } from './picture.js';
export { colorsOf, frameOf, imageDoc, TEMPLATES, themeNames, type Design, type DrawnLayer, type LayerEdit, type Template } from './og.js';
export { compose, layersOf, safeOf, smallest, type Plan } from './compose.js';
export { designOf, drawFormats, imageCatalog, imageSizes, renderDesign, sizeId, sizesOf, type ImageRequest, type Rendered } from './image.js';
export { deckCatalog, drawSlide, renderSlide, slideDesign, slideTypes, type Slide, type SlideType } from './deck.js';
export { drawItem, findItem, merchCatalog, merchItems, renderItem, PX_PER_IN, type MerchItem } from './merch.js';
export { bezier, drawVideoFrame, encode, hasFfmpeg, videoCatalog, videoFrames, videoStill, videoTemplates, type VideoOptions } from './video.js';
export { encodePng } from './png.js';
export { imagesToPdf, type PdfPage } from './pdf.js';
export { display, num, pick, suggest, unknown, write, type OutFile } from './io.js';
