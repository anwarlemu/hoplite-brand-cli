import { Code, PageBody, PageHead, Section } from "@www/components/chrome";
import { CommandList, examples, Gallery } from "@www/components/gallery";

export const metadata = { title: "Designs", description: "Make a picture, revise it in plain words or exact edits, undo, vary and check it against the brand." };

const BIN = "npx hoplite-ds";

const COMMANDS: [string, string][] = [
  ['design new <template>', "Writes a small JSON file and draws it. --size, --theme, --headline, --set slot=words, --image, -o banner."],
  ['design revise <file> "..."', "Plain words, read by rules (no model): bigger headline, logo top right, darker theme, make the globe smaller, add a badge \"New\". A part it does not understand changes nothing and lists what you can say."],
  ["design edit <file>", "Exact edits: --set headline=\"...\", --layer logo.anchor=top-right, --layer art.scale=0.8, --layer headline.dx=0.03, --hide rules, --theme, --size, --template, --seed."],
  ["design undo, redo, history, show", "Every change is kept in the file. show lists what was drawn where and what each part can do."],
  ["design variants <file>", "The same design by theme, seed or template, with one labeled sheet."],
  ["design sizes <file>", "The same design at other sizes, laid out again rather than stretched."],
  ["design compare, render, check", "Two designs side by side; PNG, SVG, JPEG, WebP or PDF; every rule, with exit 1 on an error."],
];

const steps = examples.design.filter((e) => e.id.startsWith("step"));
const sizes = examples.design.filter((e) => e.id.startsWith("size"));

export default function DesignsPage() {
  return (
    <>
      <PageHead eyebrow="Designs" title="Made, looked at, revised" description="A design is a small file any person or agent can change until it is right. Each write is drawn, checked against the brand and only then saved." />
      <PageBody className="max-w-300">
        <Code title="terminal" lang="sh" code={`${BIN} design new globe --size x-banner --headline "A workstation for your army of coding agents" -o banner\n${BIN} design revise banner "bigger headline, logo top right, darker theme"\n${BIN} design undo banner\n${BIN} design sizes banner --to og,square,story`} />
        <Section title="One session" description="An X header, as the CLI drew it at each step. The last step takes the cube back.">
          <Gallery items={steps} columns="sm:grid-cols-2" bin={BIN} />
        </Section>
        {examples.refused && (
          <Section title="Off brand is refused" description="Colors, type, the logo's size and clear space, and whole words are brand rules: nothing accepts breaking them.">
            <Code title="terminal" lang="sh" code={`${BIN} ${examples.refused.command}\n${examples.refused.text}`} />
          </Section>
        )}
        <Section title="Other sizes" description="Words wrap again, the drawing takes the room they leave, and both keep out of what the platform covers.">
          <Gallery items={sizes} columns="grid-cols-2 lg:grid-cols-3" bin={BIN} />
        </Section>
        <Section title="Commands" description="Images and slides take edits to their layers; print files, illustrations and videos take copy, theme, option, size and seed edits. Every command takes --json.">
          <CommandList rows={COMMANDS} />
        </Section>
      </PageBody>
    </>
  );
}
