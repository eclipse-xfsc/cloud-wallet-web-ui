/* eslint-disable */
import { bytes } from './decoder';
export interface Display { lang?: string; name?: string; description?: string; rendering?: { simple?: { background_color?: string; text_color?: string; logo?: { uri?: string; alt_text?: string; 'uri#integrity'?: string } }; svg_templates?: Array<{ uri: string; 'uri#integrity'?: string }> } }
export interface Metadata { name?: string; description?: string; vct?: string; extends?: string; 'extends#integrity'?: string; display?: Display[]; claims?: Array<{ path: Array<string | number | null>; display?: Array<{ lang?: string; label?: string }> }> }
const cache = new Map<string, { expires: number; promise: Promise<Metadata> }>();
export function url(value: string): string {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hostname === 'localhost' || !u.hostname.includes('.') || /^\d/.test(u.hostname) || /\.(local|internal|localhost)$/.test(u.hostname)) throw new Error('Unsupported metadata URL');
  return u.href;
}
export async function resource(uri: string, integrity?: string): Promise<string> {
  const response = await fetch(url(uri), { credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Metadata unavailable');
  const reader = response.body?.getReader(); if (!reader) throw new Error('Empty resource');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 262144) { await reader.cancel(); throw new Error('Resource too large'); } chunks.push(value); }
  const data = new Uint8Array(size); let offset = 0; for (const c of chunks) { data.set(c, offset); offset += c.length; }
  if (integrity) {
    const match = /^(sha256|sha384|sha512)-(.+)$/.exec(integrity); if (!match) throw new Error('Unsupported integrity');
    const actual = new Uint8Array(await crypto.subtle.digest(match[1].replace('sha','SHA-'), data));
    const expected = bytes(match[2]); if (actual.length !== expected.length || actual.some((b,i) => b !== expected[i])) throw new Error('Integrity mismatch');
  }
  return new TextDecoder().decode(data);
}
export async function metadata(vct: string, integrity?: string, seen: string[] = []): Promise<Metadata> {
  if (seen.includes(vct) || seen.length >= 5) throw new Error('Metadata inheritance cycle');
  const key = `${vct}|${integrity ?? ''}`;
  // Cache only individual documents, not recursive resolution.
  let entry = cache.get(key);
  if (!entry || entry.expires < Date.now()) {
    const endpoint = new URL(url(vct)); endpoint.pathname = '/.well-known/vct' + endpoint.pathname;
    const promise = resource(endpoint.href, integrity).catch(() => resource(vct, integrity)).then(text => { const m = JSON.parse(text) as Metadata; if (m.vct !== vct) throw new Error('VCT mismatch'); return m; });
    entry = { expires: Date.now() + 300000, promise }; if (cache.size >= 100) cache.delete(cache.keys().next().value as string); cache.set(key, entry); promise.catch(() => cache.delete(key));
  }
  const own = await entry.promise;
  if (!own.extends) return own;
  const parent = await metadata(own.extends, own['extends#integrity'], [...seen,vct]);
  return { ...parent, ...own, display: [...(own.display ?? []), ...(parent.display ?? [])], claims: [...(own.claims ?? []), ...(parent.claims ?? [])] };
}
export function localized<T extends {lang?: string}>(items: T[] | undefined, locale: string): T | undefined {
  if (!Array.isArray(items)) return undefined;
  return items.find(x => x.lang === locale) ?? items.find(x => x.lang?.split('-')[0] === locale.split('-')[0]) ?? items.find(x => x.lang === 'en') ?? items[0];
}
