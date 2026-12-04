// Graphe d'invalidation métier. Les événements seront ajoutés avec les services.
import { CACHE_LIFE, createInvalidators } from "./engine";
import { CACHE } from "./key";

export { CACHE };

export const CACHE_GRAPH = {} as const;

export const { invalidateCache, invalidateEvent } = createInvalidators(
  CACHE,
  CACHE_GRAPH
);

export { CACHE_LIFE };
export type { CacheLifeProfile } from "./engine";
