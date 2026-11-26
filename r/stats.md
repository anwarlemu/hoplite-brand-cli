# Stats
A row of figures, each a light number over a mono label on dashed rules; the first carries the orange node.

Install: npx hoplite-ds add stats
Requires: theme, brand-marks, utils
Packages: none
Exports: Stat, Stats
Client boundary: not required by this entry file
Reference: Built from the Hoplite website's frames, rules, keys and type; the site has no such page of its own, so it extends those patterns


## Usage
Use for proof points (figures from your own data).
- Avoid: Copy from real people or third parties
- Avoid: Values outside the brand tokens
Every part takes its copy through props.

## Examples
Example components: npx hoplite-ds add stats
[Preview](https://hoplite-ds.vercel.app/preview/stats/Preview)

examples/stats.tsx

```tsx
import { Stats } from "@/components/blocks/stats";

export function Preview() {
  return <Stats />;
}

```

## Source

components/blocks/stats.tsx

```tsx
import * as React from "react";

import { HexNode } from "@/components/site/brand-marks";
import { cn } from "@/lib/utils";

export type Stat = { value: string; label: string };

const STATS: Stat[] = [
  { value: "3x", label: "More pull requests reviewed" },
  { value: "42%", label: "Less time on setup" },
  { value: "24/7", label: "Agents at work" },
];

// A row of figures: each a light Chakra Petch number over a mono label, separated by dashed rules, with the orange
// node on the first as the site marks the one that matters.
function Stats({ title, stats = STATS, className }: { title?: React.ReactNode; stats?: Stat[]; className?: string }) {
  return (
    <section data-slot="stats" className={cn("w-full py-20 sm:py-32", className)}>
      <div className="mx-auto grid w-full max-w-320 gap-10">
        {title ? <h2 className="m-0 font-display text-h2 font-light text-fg">{title}</h2> : null}
        <dl className="m-0 grid gap-8 sm:grid-cols-3">
          {stats.map((s, i) => (
            <div key={s.label} className="ds-rule-x grid content-start gap-3 pt-6">
              <dt className="order-2 ds-label">{s.label}</dt>
              <dd className="order-1 m-0 flex items-center gap-3 font-display text-display leading-none font-light text-fg">
                {s.value}
                {i === 0 ? <HexNode active aria-hidden className="size-4" /> : null}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export { Stats };

```
