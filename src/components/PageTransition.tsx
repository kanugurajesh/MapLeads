import { ViewTransition, type ReactNode } from "react";

/**
 * Animates a page in and out on navigation (browser View Transitions, via React).
 * Links tagged `nav-forward` (drilling in) or `nav-back` (returning) slide; everything else fades.
 * Wrap each page.tsx: layouts persist across navigations, so enter/exit would never fire there.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const types = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" };
  return (
    <ViewTransition enter={types} exit={types} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
