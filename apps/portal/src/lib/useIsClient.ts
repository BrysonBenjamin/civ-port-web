import { useSyncExternalStore } from "react";

function subscribeToNothing() {
  return () => {};
}

function getClientSnapshot(): boolean {
  return true;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Returns `false` during server rendering and the initial client render (so
 * server- and client-rendered markup match for hydration), then flips to
 * `true` once the component has mounted in the browser.
 *
 * Prefer this over the classic `useState(false)` + `useEffect(() =>
 * setMounted(true), [])` idiom: that pattern calls a state setter
 * unconditionally inside an effect body, which trips
 * `react-hooks/set-state-in-effect`. `useSyncExternalStore` performs the
 * server/client snapshot swap internally, so no manual setState is needed.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribeToNothing, getClientSnapshot, getServerSnapshot);
}
