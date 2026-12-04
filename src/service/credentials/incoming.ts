/* eslint-disable */
export type Incoming = { kind: 'offer' | 'presentation'; link: string; client: string; reference: string };
export function incoming(input: string): Incoming {
  const link = input.trim();
  if (link.length > 65536) throw new Error('Request too large');
  const u = new URL(link);
  const p = u.searchParams;
  if (p.has('credential_offer') || p.has('credential_offer_uri')) {
    if (p.getAll('credential_offer').length + p.getAll('credential_offer_uri').length !== 1) throw new Error('Ambiguous offer');
    return { kind: 'offer', link, client: '', reference: '' };
  }
  if (!['openid4vp:', 'openid:', 'https:'].includes(u.protocol)) throw new Error('Unsupported request scheme');
  if (!p.get('client_id') || !['request_uri','request','presentation_definition','dcql_query'].some(k => p.get(k))) throw new Error('Invalid presentation request');
  return { kind: 'presentation', link, client: p.get('client_id')!, reference: p.get('request_uri') ?? '' };
}
export function redirectInput(href: string): string | undefined {
  const u = new URL(href);
  const link = u.searchParams.get('uri');
  if (link) return link;
  if (['credential_offer','credential_offer_uri','request_uri','request','presentation_definition','dcql_query'].some(k => u.searchParams.has(k))) return u.href;
  return undefined;
}
