# Settings page
Settings, with a fieldset for the workspace, switches in ruled rows and the ink hexagon to save.

Install: npx hoplite-ds add settings-page
Requires: theme, button, field, input, switch, typography, utils
Packages: none
Exports: SettingToggle, SettingsPage
Client boundary: yes
Reference: Built from the Hoplite website's frames, rules, keys and type; the site has no such page of its own, so it extends those patterns


## Usage
Use for account or workspace settings.
- Avoid: Copy from real people or third parties
- Avoid: Values outside the brand tokens
Every part takes its copy through props.

## Examples
Example components: npx hoplite-ds add settings-page
[Preview](https://hoplite-ds.vercel.app/preview/settings-page/Preview)

examples/settings-page.tsx

```tsx
import { SettingsPage } from "@/components/blocks/settings-page";

export function Preview() {
  return <SettingsPage />;
}

```

## Source

components/blocks/settings-page.tsx

```tsx
"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { TypographyH1, TypographyMuted } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

export type SettingToggle = { name: string; label: string; description?: string; defaultChecked?: boolean };

const TOGGLES: SettingToggle[] = [
  { name: "review", label: "Ask before merging", description: "Agents open pull requests and wait for you.", defaultChecked: true },
  { name: "digest", label: "Daily digest", description: "One email with what every agent did." },
];

// Settings: a heading and a quiet line, the workspace fields in a fieldset, then switches in ruled rows (the switch
// track turns orange when on, as the product's does), and the ink hexagon to save. The form only calls `onSubmit`.
function SettingsPage({ toggles = TOGGLES, onSubmit, className }: { toggles?: SettingToggle[]; onSubmit?: (data: FormData) => void; className?: string }) {
  return (
    <main data-slot="settings-page" className={cn("mx-auto grid w-full max-w-200 gap-10 bg-surface px-6 py-16 text-fg", className)}>
      <div className="grid gap-2">
        <TypographyH1 className="text-h2">Settings</TypographyH1>
        <TypographyMuted>Your workspace and how agents behave in it.</TypographyMuted>
      </div>
      <form
        className="grid gap-10"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.(new FormData(e.currentTarget));
        }}
      >
        <FieldSet>
          <FieldLegend>Workspace</FieldLegend>
          <FieldGroup>
            <Field>
              <FieldLabel>Name</FieldLabel>
              <Input name="workspace" defaultValue="Acme" />
            </Field>
          </FieldGroup>
        </FieldSet>
        <FieldSet>
          <FieldLegend>Agents</FieldLegend>
          <FieldGroup>
            {toggles.map((t) => (
              <Field key={t.name} orientation="horizontal" className="ds-rule-x justify-between pb-4">
                <FieldContent>
                  <FieldLabel>{t.label}</FieldLabel>
                  {t.description ? <FieldDescription>{t.description}</FieldDescription> : null}
                </FieldContent>
                <Switch name={t.name} defaultChecked={t.defaultChecked} />
              </Field>
            ))}
          </FieldGroup>
        </FieldSet>
        <Button type="submit" className="w-fit">
          Save changes
        </Button>
      </form>
    </main>
  );
}

export { SettingsPage };

```
