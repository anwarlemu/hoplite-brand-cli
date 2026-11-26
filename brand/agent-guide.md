# {{brand}} design system: instructions for agents

Use this system to build {{brand}} pages and interfaces from the user's brief. These instructions work with any agent that can read text and edit project files. The CLI is a local Node.js tool; no model account or agent-specific integration is needed for setup, discovery, installation or token checks.

## Start here

1. Read the project instructions and package.json. Identify the framework, package manager, stylesheet and import aliases. Use the user's requirements to decide whether to build new UI or restyle existing UI.
2. Read this guide, then the relevant component references. The library is at {{registry}}/components. Plain text is at {{registry}}/llms.txt; a complete copy is at {{registry}}/llms-full.txt.
3. Reuse the library's components and variants. Do not recreate them from screenshots or guess their props. Each reference contains the actual exports, dependencies, working examples and source code.

## Install and prepare a project

Requires Node.js 20 or later. Run commands from the consuming project root, not the design-system repository.

```sh
npm install --save-dev {{source}}
{{cli}} init
```

`npm install` installs the CLI only. `init` installs styles, fonts and agent instructions without converting existing components or creating conversion review tasks. It preserves other instructions already in the project. Inspect its warnings about a missing stylesheet or alias.

React components require React 19 or later, Tailwind CSS 4 and a working build. The installer follows components.json and TypeScript or JavaScript aliases; without aliases, it uses relative imports. Set up that framework first. Other frameworks can use the CSS tokens and styling guidance, but cannot render the React components.

For an existing interface that the user wants restyled, preview the explicit apply command:

```sh
npx -y {{source}} apply --dry-run
npx -y {{source}} apply
```

The apply command can adapt matching components, convert style values, and install agent rules and hooks. Color conversion is scoped to recognized components; unrelated palettes and artwork remain unchanged. The legacy bare command also converts styles; use explicit commands for setup and discovery. Subsequent runs resume review tasks. `--redo` repeats conversion. Review the diff and test existing behavior after conversion; a successful exit is not proof that the visual review is complete.

## Find, inspect and add components

```sh
{{cli}} list --json
{{cli}} show select
{{cli}} show select --json
{{cli}} add field select button --dry-run --json
{{cli}} add field select button --json
```

The add command above is an example, not the list required for every page. Choose items from `list`. `show` is read-only and works offline using the registry bundled with the CLI. `show --json` returns source, examples, usage rules, exports, dependencies and links. Hooks and helper libraries are included in the JSON index.

`add` copies source files and their transitive dependencies, installs missing npm packages, and wires the theme. Existing files are kept. Use `--overwrite` only when intentionally replacing local component changes. Read the returned file list and warnings. Generated imports and target files follow components.json and the project alias configuration. Existing utility files are preserved; brand helpers use their own names.

For HTTP-only agents, fetch `{{registryHost}}/r/index.json`, then `{{registryHost}}/r/<name>.json` or `{{registryHost}}/r/<name>.md`. Follow `requires` recursively. Each `files[].path` is relative to the source root; `files[].content` is the exact source. Each example lists its own `requires` and `packages`; install these too when using that example. Do not copy the example file as the component implementation. The CLI handles dependency ordering and theme installation for you.

The component reference states its source. `{{registryHost}}/r/audit.json` records the reference basis for all components. Many components come straight from the Hoplite website (its keys, segmented switch, nav sheet, FAQ, pricing table, code blocks and tags); the rest extend its patterns because the site has no standalone equivalent (menus, calendars, charts). Each reference says which. Do not describe extensions as exact copies of the site.

## Compose the interface

- Follow the user's brief. For new pages, add the required content and behavior. When only restyling an existing page, preserve its content, links, order and behavior unless the user requests changes.
- Use component props and variants shown in the source. Read the named example functions before composing compound components. Keep client state inside a client component when using Next.js; imports of client components can still be rendered by server pages.
- Apply color tokens by component and state (primary action, field, panel, selected, invalid), using the component reference. The restyle installs the color definitions and Tailwind aliases, then maps identified uses. Preserve shared palette definitions, chart data, artwork, gradients and unrelated colors; do not replace every occurrence of a color or repurpose a shared variable. Leave ambiguous dynamic styling for review.
- `init`, `add` and restyle install the complete token set: colors, typography, spacing, layout, radii, shadows, blur and motion. Tailwind utilities read those variables, including fractional spacing, font weights and transition durations. Keep shared values in these tokens so edits remain consistent across components.
- Use design tokens for custom styles. `{{cli}} tokens <term> --json` finds values; `{{cli}} look <element-or-file> --json` explains styling by role. Use `var(--ds-*)` in CSS or the matching Tailwind utilities.
- Three faces: Chakra Petch light for display and headings (64, 56, 44, 32, 24, 20px), Satoshi for text and controls (16px body, 14px controls, 18px light leads), Kode Mono for labels (12px capitals, `ds-label`) and code. Weights are light, regular and medium; nothing is bold. Everything sits on the warm gray ground in near-black ink; frames are square lines (with `ds-corners` ticks for art), never white cards or drop shadows. Every action is a hexagon (the Button component): one ink hexagon per view, outlined hexagons beside it. Fields are square 40px boxes on a 32 percent edge. The orange is a mark only (an error, a switch that is on, one accent word). Do not introduce unrelated colors, shadows, radii or type scales.
- Every icon is Phosphor: `@phosphor-icons/react` on the web (import from `@phosphor-icons/react/ssr` in server components), `phosphor-react-native` in native apps. Use the fill weight for navigation and object glyphs, regular for chevrons, close, plus and other line marks. Do not add another icon library or draw icons as inline SVG; `check` flags other icon packages.
- The installed stylesheet imports `./_{{bin}}/brand.css` and `./_{{bin}}/theme.css` beside the main stylesheet. `brand.css` includes tokens and base styles. Keep both imports after `@import "tailwindcss"`. Let the installer configure fonts; do not add a second font loader.
- Put one control in each Field. Field connects labels, help, errors and required state. Validation and submission belong to your form. For Select use `value` and `onValueChange`, SelectTrigger with SelectValue, and SelectContent with SelectItem; values must be non-empty strings. Give the root a `name` for FormData. Use `defaultValue` only for uncontrolled input.
- Connect every action to its intended behavior. Handle empty, loading, disabled, invalid, success and error states. Preserve keyboard controls, focus return, accessible names and native form semantics. Never present a preview's local demo action as a completed backend operation.
- Use the provided portal behavior. Surface is for an isolated preview or a scoped theme; ordinary pages do not need an extra Surface wrapper. Mount one Toaster per application when using toast notifications.

## Interaction and motion rules

- Rare triggers (onboarding, occasional feedback, celebrations) may use expressive animation. Keep it interruptible and respect reduced motion; never make an action wait for it. Repeated feedback is a frequent interaction, even if it is called a celebration.
- Tens of uses per day (hover effects, list navigation) get only subtle color, background, border-color, shadow or opacity changes, normally 100ms (the fast step). Reuse one component variant and interaction treatment for each role.
- Hundreds of uses per day, keyboard shortcuts and command palette toggles have no animation, transition or smooth-scroll wait. Use `data-ds-motion="instant"` on custom high-frequency surfaces, including portaled content. The command components already do this.
- Show press feedback on pointer-down with `:active` (or `onPointerDown` for custom drawing), never after click/touch-up. Keep the actual action on accessible click/keyboard activation. Use `touch-action: manipulation` on ordinary controls to avoid the tap delay while preserving zoom.
- Keep dimensions, padding, gaps and font metrics identical across hover, focus and pressed states. Never scale a button or change font weight from 400 to 500/600 on interaction. Change visual styling instead.
- Nothing is rounded: frames, cards, fields, panels and popups are square. Actions, tags and segmented controls are hexagons (`ds-hex-frame`, or the library's Button, Badge and Tabs); avatars, bullets and radios are point-up hexagons (`ds-hex-mark`). Only dots and a switch's track are round.
- All dropdown menus and popup panels use the shared 16px `rounded-panel` radius, including submenus, command palettes, date pickers, hover cards, tooltips, dialogs and toasts. Sheets and drawers use it on their exposed corners.
- Use shared components, size variants and spacing tokens. Equivalent sections share a gutter; equivalent controls share padding. Do not invent separate hover treatments or per-instance spacing for the same component role.
- Audit every debounce, timeout, transition wait and artificial latency. Update controlled inputs and local filtering immediately. Debounce only necessary network/background work, with immediate local feedback and stale-result cancellation. Never wait for an exit animation before accepting input or opening the next view.
- `check` reports UI timers for review. Remove artificial waits. For an essential nonblocking timer, put `// ds-latency: <specific reason>` immediately above the call, explaining what it delays and why typing/actions remain immediate. This documents an audit, not a general exemption for delayed input.
- Verify in a browser with motion enabled and reduced motion: hold a pointer down before release, type rapidly, toggle the command palette and shortcuts repeatedly, compare bounds and font weight before/after hover and press, and check consistent section/component padding. Static checks cannot establish actual usage frequency or timing by themselves.

## Make brand assets

Start with `{{cli}} manifest --json` (alias `describe`): it lists every asset command, template, size, slot, theme, slide, video, merch item, illustration subject, lockup and rule. An unknown name exits 1 and names the closest one; nothing substitutes a nearby value. Every command takes `--list` and `--json`, and the same inputs always write the same bytes.

- Share images and social posts: `{{cli}} image <globe|cube|horizon|banner|loader|logo|partner>` with copy by slot (`--headline`, `--body`, `--note2`, `--badge`, `--number`, `--foot-left`, `--foot-right`, `--partner-name`, `--progress`) or an `--input` JSON file. Only the copy you pass is drawn (`--sample` fills in sample copy on purpose), and it is drawn whole: copy that does not fit exits 1 and says how much does. `--size` takes a platform size (og, square, portrait, story, landscape, x-banner, linkedin, linkedin-banner, linkedin-page, youtube, youtube-thumbnail, email, avatar), several (`og,story`), `all`, `social` or `custom` with `--width` and `--height`; words and the logo keep out of what the platform covers. `--theme light|night|black`. `*A phrase*` in the headline takes the orange. `--image` puts the user's picture in the drawing's place. `--format png,svg,jpg,webp,pdf`. `--carousel file.json` writes several numbered images. Copy in letters the brand's faces do not have (other scripts, emoji) is refused.
- Slides: `{{cli}} deck --input deck.json` (`{ "slides": [ { "type": "cover", "title": "..." } ] }`) writes a PNG per slide and one PDF; types are cover, section, statement, bullets, stat, quote, image and end. Slots are drawn only when passed; `headline` (or `title`) is needed on most.
- Motion: `{{cli}} video <globe|cube|horizon|loader|logo> --size square|vertical|landscape` writes MP4 and WebM through ffmpeg (PNG frames without it); `--still <seconds>` writes one frame for a poster or reduced motion.
- Print: `{{cli}} merch <item> --variant <id>` writes print files at real size with bleed and safe area; sizes are vendor conventions to confirm. Only the approved lockups and token colors are used.
- Illustrations: `{{cli}} illustrate <globe|dome|cube|node|loader>` or `--image <file>`; the rules are in `brand/illustration.md`. SVG keeps every line a vector path.
- Figma: `{{cli}} figma tokens | push | pull | check` writes files and prints the Figma MCP calls in order; the CLI never calls Figma itself.
- Never put third-party logos, real people's names or real testimonials in an asset: use Acme and a role ("Head of engineering, Acme"), or the user's own files through `--image` and `--partner`.

## I need ... (the command)

| I need | Run |
| --- | --- |
| A post, link preview, banner, header, thumbnail, pin or story | `{{cli}} image <template> --size <platform>` (several: `--size og,story`) |
| To change it until the person is happy | `{{cli}} design new <template> ...`, then `design revise` or `design edit` |
| A layout no template has | `{{cli}} design new compose --size <id>`, then `design compose add <file> <block> ...` |
| A quote, stat, launch, pricing, event, hiring, comparison, chart or flow card | `{{cli}} starter <name> --set block.slot="..."` (`starter --list`) |
| A one-pager, case study, report cover, letterhead, business card, signature, name tag or certificate | `{{cli}} starter <name> --set ... --format pdf` |
| A display ad (IAB sizes) | `{{cli}} starter ad-medium-rectangle` (and the other `ad-` starters) |
| A carousel | `{{cli}} image --carousel slides.json` |
| Slides | `{{cli}} deck --input deck.json` (agenda, timeline, team, chart, comparison, image-grid and qa too) |
| Motion | `{{cli}} video <template or stat or lower-third> --format mp4,webm,gif` |
| Favicons and app icons | `{{cli}} icons` |
| A video-call background or a wallpaper | `{{cli}} starter meeting-background` (or `desktop-wallpaper`, `phone-wallpaper`) |
| Print | `{{cli}} merch <item>` |
| An email | `{{cli}} email <newsletter or announcement or receipt or password-reset> --input words.json` |
| A web page | `{{cli}} design page compose outline.json`, or `add` the library's blocks |

Every one of these draws only the words passed (or `--sample`), keeps them whole, and is checked against the brand.

## Any layout, never only the templates

The templates are starting points, not limits. When a person asks for an arrangement no template has, make it:

- **Ads and posts from a brief:** `{{cli}} design ad brief.md` lays the brief's parts (headline, supporting line, label,
  stat, quote, search prompt, plan, offer, features, pictures, button) out on the brand's grid in its own blocks. A
  `## Layout` section says how in plain words, one row per line from the top, parts side by side split by commas:
  `headline top left`, `stat left, quote right`, `three photos in a row`, `button bottom right`. Without one it makes
  stacked, centered and two-column arrangements of every part. Each result passes the brand check and is a design file.
- **Any graphic at any size:** `{{cli}} design new compose --size <size>`, then
  `{{cli}} design compose add|move|span|remove|order <file> ...` puts any of the brand's blocks (`{{cli}} design --help`
  lists them) on any cells. `{{cli}} design revise <file> "stat on the right, bigger headline"` takes plain words.
- **A template, rearranged:** start from a template and revise or move its parts; nothing stays in the template's
  arrangement unless the person wants it.
- **Pages and sections:** `{{cli}} design page compose outline.json` builds a page from the brand's sections in any
  order, and the library's components combine freely in code.

Only the brand's rules are fixed (its colors, type, logo, contrast and clear space); the arrangement is whatever the
person asks for.

## Revising a design

When the person will want changes (a banner, a post, a slide), work on a design file instead of a one-off image:

1. Make it: `{{cli}} design new globe --size x-banner --headline "..." -o banner` writes banner.design.json and banner.png. `{{cli}} design templates` lists what a design can start from.
2. Look at the PNG yourself before showing it.
3. Change it: `{{cli}} design revise banner "bigger headline, logo top right, darker theme"` takes plain words (no model; a part it does not understand changes nothing and lists what it can do), or `{{cli}} design edit banner --set headline="..." --layer art.scale=0.8 --layer headline.dx=0.03 --hide rules --theme night --size story --template cube --seed 5` makes exact changes. Switching size or template keeps the copy. `{{cli}} design show banner` lists every layer and its range. If you reason about what the person meant, use `edit`.
4. Check it: every write is checked and an error changes nothing. Composition rules (`overlap`, `safe-area`, `cut`, `small-text`) can be accepted with `--allow <rule>` when the person asks for that; color, contrast, type, the logo and whole words never can.
5. Repeat until the person is happy. `undo`, `redo`, `history`, `variants --by theme|seed|template` (one labeled sheet), `sizes --to og,story`, `compare a b` and `render --format png,svg,jpg,webp,pdf --scale 2` do the rest.

Never edit the PNG or SVG by hand, and never write colors, fonts or effects into the file: the engine draws only the brand's. Print files, illustrations and videos (`design new poster`, `illustration-globe`, `video-loader`) take copy, theme, option, size and seed edits.

## Verify before finishing

1. Run the consuming project's type checks, tests and production build.
2. Run `{{cli}} check --json`. Exit 0 means no detected token or interaction violations; exit 1 means unresolved violations or a command error. Read the JSON result, fix the findings and rerun. Static checks do not replace accessibility and interaction testing.
3. Test every interaction with mouse and keyboard. Submit invalid and valid forms, choose options, open and close overlays, and test loading/error paths. Check desktop and phone widths, focus visibility, overflow and reduced-motion behavior.
4. Compare screenshots against the relevant library previews and reference. `{{cli}} review http://localhost:3000 --any` can capture and review a running page. It requires playwright-core and Chromium. Automated scoring uses an available supported reviewer; if none is available, read the saved screenshots and report a manual review. Never claim an independent score that was not produced.
5. Report what changed, which checks passed, and any remaining limitations. If conversion left follow-up tasks, complete or report them explicitly.

## Instructions and hooks

`init` and conversion install AGENTS.md and a local `.ds/agent-guide.md`, plus supported agent instruction files and hook configuration. Agents that do not load those files automatically should read them explicitly. Hooks support Claude Code, Codex and Cursor when enabled by that tool; other agents run the CLI checks directly. Codex hook activation may require the user's `/hooks` trust step. No hook integration is required to use the components correctly.

Read-only commands: `guide`, `list`, `show`, `look`, `tokens`, `check` without `--fix`.
Commands that write project files: `init`, `add`, `apply`, the legacy bare conversion command, `check --fix`, and review/snapshot state updates. Use `--dry-run` with `init`, `add` or conversion to inspect planned writes. JSON goes to stdout and progress goes to stderr. Installation/build failures return a nonzero exit code.

## Project configuration and agent handoff

Start with `{{cli}} info --json`, then `search <term> --json` and `view <names...> --json`. These commands are read-only. `show` and `inspect` remain aliases of `view`.

`add` respects components.json, inherited TypeScript or JavaScript aliases, the target stylesheet and the package manager. It emits JSX/JS when `tsx` is false, installs the theme and agent guidance, and preserves differing local files. Use `add <names...> --diff` to review changes before `--overwrite`. Use `--cwd <app>` from a repository root. For shared workspace packages, use the upstream installer described below.

`create --template vite --name <directory>` scaffolds a new app and installs brand components. `init` configures an existing app; `init button card` also adds components. `apply --dry-run --json` previews a requested conversion of existing styles. Do not run conversion to discover or install the library.

Portable skills are installed in `.agents/skills/{{bin}}/SKILL.md` and `.claude/skills/{{bin}}/SKILL.md`; the full guide is `.ds/agent-guide.md`. Read `add --view` or the installed source for imports resolved to this project's paths. The installed brand utility is separate from the application's existing `lib/utils` exports.

The standard shadcn registry is configured under `@{{bin}}` in components.json. For workspace routing, install with `{{cli}} shadcn add @{{bin}}/theme @{{bin}}/button`. Include the theme explicitly with upstream shadcn so existing font and color aliases are updated. Native `add` applies it automatically.

Advanced operations use pinned shadcn 4.22.1: `shadcn <args...>`, `mcp`, `registry`, `preset`, `migrate`, `eject`, and `build`. These need network access on first use and preserve upstream output formats. Native brand commands accept `--json`. Preset/base changes are upstream operations that may change the brand; use them only when requested. MCP configuration alone does not prove the agent host has loaded its server.

The explicit `apply` command scopes color conversion to recognized components and preserves unrelated artwork and shared palette data. The legacy bare-command conversion remains for compatibility; use `apply` for new restyling tasks.
