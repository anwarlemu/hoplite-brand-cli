# Careers page
Careers, with the display heading and lead and the open roles as ruled rows with mono labels.

Install: npx hoplite-ds add careers-page
Requires: theme, footer, site-header, typography, utils
Packages: none
Exports: Role, CareersPage
Client boundary: not required by this entry file
Reference: Built from the Hoplite website's frames, rules, keys and type; the site has no such page of its own, so it extends those patterns


## Usage
Use for the careers route; roles come through props.
- Avoid: Copy from real people or third parties
- Avoid: Values outside the brand tokens
Every part takes its copy through props.

## Examples
Example components: npx hoplite-ds add careers-page
[Preview](https://hoplite-ds.vercel.app/preview/careers-page/Preview)

examples/careers-page.tsx

```tsx
import { CareersPage } from "@/components/blocks/careers-page";

export function Preview() {
  return <CareersPage />;
}

```

## Source

components/blocks/careers-page.tsx

```tsx
import * as React from "react";

import { Footer } from "@/components/blocks/footer";
import { SiteHeader } from "@/components/blocks/site-header";
import { TypographyDisplay, TypographyLead } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

export type Role = { title: string; team: string; location: string; href: string };

const ROLES: Role[] = [
  { title: "Product engineer", team: "Workstation", location: "Remote", href: "#product-engineer" },
  { title: "Infrastructure engineer", team: "Sandboxes", location: "Remote", href: "#infrastructure-engineer" },
  { title: "Designer", team: "Brand and product", location: "Remote", href: "#designer" },
];

// Careers: the display heading and a lead, then the open roles as ruled rows (the title in graphite turning ink under
// the pointer, the team and place as mono labels), as the site sets its lists.
function CareersPage({ title = "Build the workstation with us.", lead = "A small team making software you would happily sit in front of all day.", roles = ROLES, className }: { title?: string; lead?: string; roles?: Role[]; className?: string }) {
  return (
    <div data-slot="careers-page" className={cn("bg-surface text-fg", className)}>
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-320 gap-12 py-20 sm:py-32">
        <div className="grid max-w-180 gap-6">
          <TypographyDisplay>{title}</TypographyDisplay>
          <TypographyLead>{lead}</TypographyLead>
        </div>
        <ul className="m-0 grid list-none p-0">
          {roles.map((r) => (
            <li key={r.href} className="ds-rule-x">
              <a href={r.href} className="grid gap-2 py-6 text-fg-secondary transition-colors duration-base ease-out hover:text-fg motion-reduce:transition-none sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                <span className="font-display text-h5 font-light">{r.title}</span>
                <span className="ds-label">{r.team}</span>
                <span className="ds-label">{r.location}</span>
              </a>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}

export { CareersPage };

```
