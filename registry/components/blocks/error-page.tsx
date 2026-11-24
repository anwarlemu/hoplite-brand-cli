import * as React from "react";

import { Footer } from "@/components/blocks/footer";
import { SiteHeader } from "@/components/blocks/site-header";
import { NodeTree } from "@/components/site/brand-marks";
import { Button } from "@/components/ui/button";
import { TypographyDisplay, TypographyLead } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

// The 500 page, the 404's sibling: the mono code, a display line and a lead, a key to try again and one home, and a
// branch drawing whose last leaf is the failed step, inside corner ticks.
function ErrorPage({
  code = "Error 500",
  title = "Something broke on our side.",
  lead = "The request did not finish. Try again in a moment; if it keeps happening, the status page says why.",
  onRetry,
  className,
}: {
  code?: string;
  title?: string;
  lead?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div data-slot="error-page" className={cn("bg-surface text-fg", className)}>
      <SiteHeader />
      <main className="mx-auto w-full max-w-320 py-20 sm:py-32">
        <div className="ds-corners grid gap-12 p-8 sm:p-16 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-center">
          <div className="grid gap-6">
            <p className="ds-label m-0">{code}</p>
            <TypographyDisplay>{title}</TypographyDisplay>
            <TypographyLead>{lead}</TypographyLead>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button onClick={onRetry}>Try again</Button>
              <Button variant="outline" render={<a href="/" />}>
                Back home
              </Button>
            </div>
          </div>
          <NodeTree root="Request" rootNote="POST /run" leaves={[{ title: "Queue", note: "ok" }, { title: "Sandbox", note: "ok" }, { title: "Server", note: "500", active: true }]} />
        </div>
      </main>
      <Footer />
    </div>
  );
}

export { ErrorPage };
