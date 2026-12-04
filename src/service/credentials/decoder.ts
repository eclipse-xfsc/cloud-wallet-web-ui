/* eslint-disable */
export type Claims = Record<string, unknown>;
export interface Credential {
  id: string;
  format: string;
  type: string;
  issuer: string;
  claims: Claims;
  integrity?: string;
}
const object = (v: unknown): v is Claims => v !== null && typeof v === 'object' && !Array.isArray(v);
const safe = (k: string): boolean => !['__proto__', 'constructor', 'prototype'].includes(k);
export function bytes(s: string): Uint8Array {
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
function json(s: string): unknown { return JSON.parse(new TextDecoder().decode(bytes(s))); }
export async function hash(s: string, alg = 'SHA-256'): Promise<string> {
  const b = await crypto.subtle.digest(alg, new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decode(id: string, raw: unknown): Promise<Credential> {
  if (object(raw) && typeof raw.data === 'string') return decode(id, raw.data);
  const value = typeof raw === 'string' && raw.trim().startsWith('{') ? JSON.parse(raw) : raw;
  if (object(value)) {
    const types = Array.isArray(value.type) ? value.type : [value.type];
    const issuer = object(value.issuer) ? value.issuer.id : value.issuer;
    return { id, format: 'LDP VC', type: String(types.filter(t => t && t !== 'VerifiableCredential').pop() ?? 'VerifiableCredential'), issuer: String(issuer ?? ''), claims: object(value.credentialSubject) ? value.credentialSubject : { credentialSubject: value.credentialSubject } };
  }
  if (typeof value !== 'string') throw new Error('Unsupported credential');
  const [jwt, ...parts] = value.split('~');
  const segments = jwt.split('.');
  if (segments.length !== 3) throw new Error('Invalid JWT');
  const payload = json(segments[1]);
  if (!object(payload)) throw new Error('Invalid payload');
  const alg = ({ 'sha-256': 'SHA-256', 'sha-384': 'SHA-384', 'sha-512': 'SHA-512' } as Record<string,string>)[String(payload._sd_alg ?? 'sha-256')];
  if (!alg) throw new Error('Unsupported disclosure algorithm');
  const disclosures = new Map<string, unknown[]>();
  for (const part of parts.filter(Boolean)) {
    if (part.includes('.')) continue;
    const d = json(part);
    if (!Array.isArray(d) || ![2,3].includes(d.length) || typeof d[0] !== 'string') throw new Error('Invalid disclosure');
    disclosures.set(await hash(part, alg), d);
  }
  const used = new Set<string>();
  function take(h: unknown, length: number): unknown[] | undefined {
    if (typeof h !== 'string') throw new Error('Invalid digest');
    const d = disclosures.get(h);
    if (!d) return undefined;
    if (used.has(h) || d.length !== length) throw new Error('Invalid disclosure reference');
    used.add(h); return d;
  }
  function expand(v: unknown): unknown {
    if (Array.isArray(v)) return v.flatMap(item => {
      if (object(item) && Object.keys(item).length === 1 && '...' in item) {
        const d = take(item['...'], 2); return d ? [expand(d[1])] : [];
      }
      return [expand(item)];
    });
    if (!object(v)) return v;
    const out: Claims = {};
    for (const [k, x] of Object.entries(v)) if (safe(k) && !['_sd','_sd_alg'].includes(k)) out[k] = expand(x);
    if (Array.isArray(v._sd)) for (const h of v._sd) {
      const d = take(h, 3); if (!d) continue;
      const k = d[1];
      if (typeof k !== 'string' || !safe(k) || ['_sd','_sd_alg','...'].includes(k) || Object.prototype.hasOwnProperty.call(out,k)) throw new Error('Invalid disclosed claim');
      out[k] = expand(d[2]);
    }
    return out;
  }
  const claims = expand(payload) as Claims;
  if (used.size !== disclosures.size) throw new Error('Unbound disclosure');
  if (object(claims.vc)) { const vc = claims.vc; const types = Array.isArray(vc.type) ? vc.type : [vc.type]; return {id, format:'JWT VC', type:String(types.filter(t=>t && t!=='VerifiableCredential').pop() ?? ''), issuer:String(claims.iss ?? ''), claims:object(vc.credentialSubject)?vc.credentialSubject:vc}; }
  return { id, format: claims.vct ? 'SD-JWT VC' : 'JWT', type: String(claims.vct ?? ''), issuer: String(claims.iss ?? ''), claims, integrity: typeof claims['vct#integrity'] === 'string' ? claims['vct#integrity'] : undefined };
}
