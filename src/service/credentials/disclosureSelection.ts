import type { Credential } from './decoder';

interface RequestedClaim {
  path?: Array<string | number | null>;
}

// The signer API accepts attribute names. Only unambiguous top-level paths
// are supported here; nested/array paths need a verified signer contract.
export function disclosureSelection(
  credential: Credential | undefined,
  claims: RequestedClaim[]
): { valid: boolean; disclosures: string[] } {
  if (!credential) return { valid: false, disclosures: [] };
  if (credential.format !== 'SD-JWT VC') return { valid: true, disclosures: [] };
  const names: string[] = [];
  for (const claim of claims) {
    const path = claim.path;
    if (
      !path ||
      path.length !== 1 ||
      typeof path[0] !== 'string' ||
      !path[0] ||
      !Object.prototype.hasOwnProperty.call(credential.claims, path[0])
    )
      return { valid: false, disclosures: [] };
    names.push(path[0]);
  }
  // Empty frames have ambiguous semantics in the backend; fail closed.
  return { valid: names.length > 0, disclosures: [...new Set(names)] };
}
