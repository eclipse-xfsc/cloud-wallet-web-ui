export type CredentialOfferPayload =
  | { credential_offer: string }
  | { credential_offer_uri: string };

/** Select the REST field while preserving the original OID4VCI link. */
export function parseCredentialOffer(input: string): CredentialOfferPayload {
  const link = input.trim();
  const url = new URL(link);
  const offers = url.searchParams.getAll('credential_offer');
  const uris = url.searchParams.getAll('credential_offer_uri');

  if (offers.length + uris.length !== 1) {
    throw new Error('Expected exactly one credential offer parameter');
  }
  if (offers[0]?.trim()) return { credential_offer: link };
  if (uris[0]?.trim()) return { credential_offer_uri: link };
  throw new Error('Empty credential offer');
}
