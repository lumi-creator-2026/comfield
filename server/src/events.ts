import type { ServerEvent } from "../../shared/types";

type Listener = (event: ServerEvent) => void;

const listeners = new Set<Listener>();

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function publish(event: ServerEvent): void {
  for (const fn of listeners) {
    try {
      fn(event);
    } catch (err) {
      console.error("[events] listener failed", err);
    }
  }
}
