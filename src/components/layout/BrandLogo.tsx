import { cn } from "@/lib/cn";

/**
 * The brand (2026-11-04): "Rrelentless" (the brand name: the double R is intended, not a typo)
 * over "Product Studio", beside the logo: the mock-up's own shield-check drawing on a tile in
 * the brand burgundy (`logo` tokens). One component for the sidebar (`AppShell`) and the sign-in
 * and invitation pages (`AuthLayout`, 2026-11-05), so the two never drift apart.
 *
 * - `compact`: the small version for the toolbar below `lg` (smaller tile, name only).
 * - `onNavy`: white text, for the sign-in page's navy brand panel.
 */
export function BrandLogo({ compact = false, onNavy = false }: { compact?: boolean; onNavy?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className={cn(
          "flex shrink-0 items-center justify-center rounded-control bg-gradient-to-tr from-logo-deep to-logo text-white shadow-md shadow-logo/20",
          compact ? "size-8" : "size-10 ring-4 ring-logo/10",
          onNavy && "ring-white/15",
        )}
      >
        <svg className={compact ? "size-4" : "size-5"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
          />
        </svg>
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn("text-headline", onNavy ? "text-white" : "text-label", compact && "truncate")}>
          Rrelentless
        </span>
        {!compact && (
          <span className={cn("text-footnote", onNavy ? "text-hero-label-secondary" : "text-label-secondary")}>
            Product Studio
          </span>
        )}
      </span>
    </div>
  );
}
