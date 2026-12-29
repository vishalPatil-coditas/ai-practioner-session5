import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False until the page's script has taken over. Before that the browser acts alone: it would submit
 * a form to the page, or change a checkbox that saves nothing.
 */
export function useReady(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
