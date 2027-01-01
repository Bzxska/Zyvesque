import { DEFAULT_STORE_COLLECTIONS } from '../data/seedCatalog';
import type { Product, StoreCollection, StoreConfig } from '../types/store';

export const MAX_COLLECTIONS = 20;

export function generateCollectionId(name: string, existingIds: Iterable<string> = []): string {
  const used = new Set(Array.from(existingIds, (id) => id.toLowerCase()));
  const ascii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const base = ascii.length >= 2 ? `col-${ascii}` : `col-${Math.random().toString(36).slice(2, 7)}`;
  let candidate = base.slice(0, 40);
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base.slice(0, 36)}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function sanitizeCollections(raw: unknown): StoreCollection[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: StoreCollection[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const rawId =
      typeof rec.id === 'string'
        ? rec.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)
        : '';
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 80) : '';
    if (!rawId || rawId.length < 2 || !name || name.length < 2 || seen.has(rawId)) continue;
    seen.add(rawId);
    const kicker =
      typeof rec.kicker === 'string' && rec.kicker.trim()
        ? rec.kicker.trim().slice(0, 60)
        : undefined;
    const subtitle =
      typeof rec.subtitle === 'string' && rec.subtitle.trim()
        ? rec.subtitle.trim().slice(0, 300)
        : undefined;
    out.push({
      id: rawId,
      name,
      ...(kicker ? { kicker } : {}),
      ...(subtitle ? { subtitle } : {}),
      active: Boolean(rec.active),
    });
    if (out.length >= MAX_COLLECTIONS) break;
  }
  return out;
}

export function resolveStoreCollections(
  config?: Pick<StoreConfig, 'collections'> | null
): StoreCollection[] {
  const sanitized = sanitizeCollections(config?.collections);
  if (sanitized.length > 0) return sanitized;
  return DEFAULT_STORE_COLLECTIONS.map((col) => ({ ...col }));
}

export interface CollectionProductGroup {
  collection: StoreCollection | null;
  products: Product[];
}

export function groupProductsByCollection(
  products: Product[],
  collections: StoreCollection[] = []
): CollectionProductGroup[] {
  const activeCollections = collections.filter((c) => c.active);
  if (activeCollections.length === 0) {
    return products.length > 0 ? [{ collection: null, products }] : [];
  }

  // When only one active collection exists (e.g. Midnight Collection),
  // include unassigned products under it instead of splitting into "Other".
  if (activeCollections.length === 1) {
    return products.length > 0
      ? [{ collection: activeCollections[0], products }]
      : [];
  }

  const buckets = new Map<string, Product[]>();
  for (const col of activeCollections) {
    buckets.set(col.id, []);
  }
  const unassigned: Product[] = [];

  for (const product of products) {
    const cid = product.collectionId?.trim();
    if (cid && buckets.has(cid)) {
      buckets.get(cid)!.push(product);
    } else {
      unassigned.push(product);
    }
  }

  const groups: CollectionProductGroup[] = [];
  for (const col of activeCollections) {
    const list = buckets.get(col.id) ?? [];
    if (list.length > 0) {
      groups.push({ collection: col, products: list });
    }
  }
  if (unassigned.length > 0) {
    groups.push({ collection: null, products: unassigned });
  }
  return groups;
}
