import type { Match, Request, SourceId } from "./protocol.js";
import { mosfilm } from "./sources/mosfilm.js";
import { culture } from "./sources/culture.js";

export type Source = {
  id: SourceId;
  search(input: Request, signal: AbortSignal): AsyncGenerator<Match>;
};

export const sources = [mosfilm, culture];
export const cachePrefix = "matches:v1:";
type CacheEntry = { items: Match[]; until: number };

export async function* cachedMatches(source: Source, input: Request, signal: AbortSignal) {
  if (input.country !== "RU") return;
  const bytes = new TextEncoder().encode(JSON.stringify([source.id, input]));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const key = cachePrefix + Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  const cached = (await chrome.storage.local.get(key))[key] as CacheEntry | undefined;
  signal.throwIfAborted();
  if (cached && cached.until > Date.now()) {
    yield* cached.items;
    return;
  }
  const items: Match[] = [];
  for await (const item of source.search(input, signal)) {
    signal.throwIfAborted();
    items.push(item);
    yield item;
  }
  signal.throwIfAborted();
  const allKeys = (await chrome.storage.local.getKeys()).filter(key => key.startsWith(cachePrefix));
  if (allKeys.length >= 100) {
    const records = await chrome.storage.local.get(allKeys) as Record<string, CacheEntry>;
    const oldest = Object.keys(records).sort((a,b) => records[a]!.until - records[b]!.until);
    await chrome.storage.local.remove(oldest.slice(0,20));
  }
  await chrome.storage.local.set({ [key]: { items, until: Date.now() + (items.length ? 6 * 60 : 10) * 60_000 } });
}