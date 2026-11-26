# Newsletter
The newsletter band inside corner ticks with the heading and lead, the square email field and the ink hexagon.

Install: npx hoplite-ds add newsletter
Requires: theme, button, field, input, utils
Packages: none
Exports: Newsletter
Client boundary: yes
Reference: Built from the Hoplite website's frames, rules, keys and type; the site has no such page of its own, so it extends those patterns


## Usage
Use once, before the footer or after the closing call to action.
- Avoid: Copy from real people or third parties
- Avoid: Values outside the brand tokens
Every part takes its copy through props.

## Examples
Example components: npx hoplite-ds add newsletter
[Preview](https://hoplite-ds.vercel.app/preview/newsletter/Preview)

examples/newsletter.tsx

```tsx
import { Newsletter } from "@/components/blocks/newsletter";

export function Preview() {
  return <Newsletter />;
}

```

## Source

components/blocks/newsletter.tsx

```tsx
"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// The newsletter band: a Chakra Petch heading and a light lead at the left, the square email field and the ink hexagon
// at the right, inside corner ticks. The form only calls `onSubmit`; wire it to your own list.
function Newsletter({
  title = "Notes from the workstation.",
  lead = "What shipped and what we learned, once a month.",
  action = "Subscribe",
  note,
  onSubmit,
  className,
}: {
  title?: React.ReactNode;
  lead?: React.ReactNode;
  action?: string;
  note?: React.ReactNode;
  onSubmit?: (data: FormData) => void;
  className?: string;
}) {
  return (
    <section data-slot="newsletter" className={cn("w-full py-20 sm:py-32", className)}>
      <div className="ds-corners mx-auto grid w-full max-w-320 gap-8 p-8 sm:p-16 lg:grid-cols-2 lg:items-end">
        <div className="grid gap-4">
          <h2 className="m-0 font-display text-h2 font-light text-fg">{title}</h2>
          {lead ? <p className="m-0 text-body-lg font-light text-fg-secondary">{lead}</p> : null}
        </div>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.(new FormData(e.currentTarget));
          }}
        >
          <Field>
            <FieldLabel>Email</FieldLabel>
            <div className="flex flex-wrap gap-3">
              <Input name="email" type="email" autoComplete="email" required className="min-w-0 flex-1" />
              <Button type="submit">{action}</Button>
            </div>
            {note ? <FieldDescription>{note}</FieldDescription> : null}
          </Field>
        </form>
      </div>
    </section>
  );
}

export { Newsletter };

```
