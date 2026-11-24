"use client";

import * as React from "react";

import { Lockup } from "@/components/site/brand-marks";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { TypographyH2, TypographyMuted } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

// Sign in: the lockup over a square panel with the heading, a provider key, the dashed separator, email and password
// fields and the ink hexagon; a quiet line under it to create an account. The form only calls `onSubmit`.
function SignInPage({
  title = "Sign in to your workstation",
  provider = "Continue with GitHub",
  onProvider,
  onSubmit,
  signUpHref = "#sign-up",
  className,
}: {
  title?: string;
  provider?: string | null;
  onProvider?: () => void;
  onSubmit?: (data: FormData) => void;
  signUpHref?: string;
  className?: string;
}) {
  return (
    <main data-slot="sign-in-page" className={cn("grid min-h-svh place-items-center bg-surface px-6 py-16 text-fg", className)}>
      <div className="grid w-full max-w-100 gap-8">
        <Lockup className="h-6 w-auto" />
        <Card className="grid gap-6 sm:p-10">
          <TypographyH2 className="text-h4">{title}</TypographyH2>
          {provider ? (
            <>
              <Button variant="outline" onClick={onProvider}>
                {provider}
              </Button>
              <FieldSeparator>or</FieldSeparator>
            </>
          ) : null}
          <form
            className="grid gap-6"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit?.(new FormData(e.currentTarget));
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel>Email</FieldLabel>
                <Input name="email" type="email" autoComplete="email" required />
              </Field>
              <Field>
                <FieldLabel>Password</FieldLabel>
                <Input name="password" type="password" autoComplete="current-password" required />
              </Field>
            </FieldGroup>
            <Button type="submit">Sign in</Button>
          </form>
        </Card>
        <TypographyMuted>
          New here?{" "}
          <a href={signUpHref} className="text-fg underline-offset-4 transition-colors duration-base ease-out hover:text-fg-secondary motion-reduce:transition-none">
            Create an account
          </a>
        </TypographyMuted>
      </div>
    </main>
  );
}

export { SignInPage };
