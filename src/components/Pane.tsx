import { ErrorBoundary } from "react-error-boundary";
import type { ReactNode } from "react";
import ErrorFallback from "./ErrorFallback";
import { cn } from "@/lib/utils";

export default function Pane({
  title,
  children,
  className,
  main = false,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  main?: boolean;
}) {
  return (
    <section aria-label={title} data-main={main} className={cn("pane", className)}>
      <h2 className="pane-title">{title}</h2>
      <ErrorBoundary FallbackComponent={ErrorFallback} resetKeys={[title]}>
        {children}
      </ErrorBoundary>
    </section>
  );
}
