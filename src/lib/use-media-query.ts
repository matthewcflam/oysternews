import { useCallback, useSyncExternalStore } from "react";

// Matches the `@media (max-width: 640px)` block in globals.css; change both together.
export const MOBILE_QUERY = "(max-width: 640px)";

// The server snapshot is false: SSR renders the desktop layout, and nothing is selected at
// SSR, so the first client render after hydration is the only one that differs.
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  );
}
