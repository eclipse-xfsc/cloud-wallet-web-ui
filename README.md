# XFSC Cloud Wallet – Backend API Contract

This document defines the 16 functional operations selected from the wallet's mock backend for integration with the XFSC Account Service and its downstream components. Source: `mock/backend.mjs` and `mock/presentation-selection.mjs` in `cloud-wallet-web-ui-refactoring-login-debug.zip`. Demo-only generators, legacy compatibility routes and mock authentication are deliberately excluded. This is a mock-derived integration contract, not a claim that the production UI or existing XFSC services already implement it.

## Common conventions

- Canonical paths use `/api`; the integrated demo additionally accepts `/api/mock` in place of `/api`.
- All operations below require `Authorization: Bearer <access_token>`. Production must validate Keycloak access tokens (signature, issuer, audience, expiry and applicable authorization), rather than the mock's HS256 session tokens. Scope data by trusted tenant and subject; never trust a caller-supplied user ID.
- Send `Content-Type: application/json` and a JSON body for every POST or PUT, including `{}` for bodyless actions. Responses are JSON with `Cache-Control: no-store` in the mock.
- Successful operations return HTTP 200 unless specified. Errors have shape `{"error":"message"}`. Common mock errors: 400 malformed JSON or invalid input, 401 invalid token, 404 unknown resource or route, 500 unexpected failure. Production should also distinguish 403 authorization failures and upstream outages; these are recommendations, not mock behavior.
- IDs are strings; item routes in the mock accept letters, digits and hyphens. Timestamps are ISO 8601 strings. No pagination is implemented.

## Endpoint overview

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/configuration/user` | User preferences |
| PUT | `/api/configuration/language` | Update language |
| POST | `/api/credentials` | Filter stored credentials |
| GET | `/api/history` | Event history |
| GET | `/api/offers` | List offers |
| GET | `/api/offers/{id}` | Offer details |
| POST | `/api/offers/{id}/accept` | Accept offer |
| POST | `/api/offers/{id}/deny` | Decline offer |
| GET | `/api/presentations` | List requests |
| POST | `/api/presentations` | Import presentation request |
| GET | `/api/presentations/{id}` | Request details |
| GET | `/api/presentations/{id}/candidates` | DCQL candidates |
| POST | `/api/presentations/{id}/approve` | Approve selection |
| POST | `/api/presentations/{id}/reject` | Reject request |
| GET | `/api/presentations/{id}/response` | Retrieve response |
| POST | `/api/links/resolve` | Resolve incoming link |

## Shared data models

The following TypeScript shapes describe mock responses, not existing XFSC service DTOs. `demo` is a mock marker; production must not generate demo proofs or claim demo credentials are genuine.

```ts
type Format = 'dc+sd-jwt' | 'ldp_vc';
type Claims = Record<string, unknown>;
type RawCredential = string | Record<string, unknown>;
interface Configuration { language: 'de' | 'en'; historyLimit: number }
interface Credential {
  id: string; name: string; format: Format; issuer: string;
  issuedAt: string; claims: Claims; raw: RawCredential; demo?: boolean;
}
interface Selection { queryId: string; credentialId: string; disclosures: string[] }
interface HistoryEvent {
  id: string; type: string; event: string; timestamp: string;
  credentialId?: string; offerId?: string; presentationId?: string;
  recipient?: string; sharedClaims?: Record<string, unknown>; selections?: Selection[];
}
interface Offer {
  id: string; status: 'received' | 'accepted' | 'denied';
  credential: Credential; createdAt: string; receipt?: HistoryEvent;
}
interface Presentation {
  id: string; status: 'pending' | 'completed' | 'rejected';
  recipient: string; purpose: string; requestedClaims: string[];
  nonce: string; profile: 'employment' | 'combined'; createdAt: string;
  response?: PresentationResponse; sharedClaims?: SharedClaims;
  selections?: Selection[]; receipt?: HistoryEvent;
}
type SharedClaims = Record<string, Record<string, Claims>>;
interface PresentationResponse {
  vp_token: Record<string, RawCredential[]>; state: string; nonce: string;
  selections: Selection[]; sharedClaims: SharedClaims;
  demo?: boolean; transactionId: string;
}
```

## 1. User configuration

### GET `/api/configuration/user`

No path/query parameters or body. Returns `Configuration`, e.g. `{"language":"de","historyLimit":50}`. Mock defaults are shown; historyLimit is not enforced by the mock history endpoint.

### PUT `/api/configuration/language`

No path/query parameters. Body: `{"language":"en"}`. Only `de` and `en` are accepted; other values return 400. Returns the updated full `Configuration`.

## 2. Credential storage

### POST `/api/credentials`

No path/query parameters. Body:

```json
{"filter":{"search":"Alex","format":"dc+sd-jwt","issuer":"XFSC Demo-Aussteller"}}
```

All three filter properties are optional strings. Use `{"filter":{}}` for all credentials. The mock also accepts `{}` or a null filter. Unknown top-level or filter keys and non-string filter values return 400. Search is trimmed and case-insensitive across name, issuer and claim values; format and issuer are exact matches. Returns `Credential[]` (empty array if no match). Other HTTP methods return 405 with `Allow: POST`.

Example response (raw value abbreviated):

```json
[{"id":"employee-1","name":"Employee credential","format":"dc+sd-jwt","issuer":"XFSC Demo-Aussteller","issuedAt":"2026-01-01T12:00:00Z","claims":{"Vorname":"Alex","Organisation":"Beispiel GmbH"},"raw":"<compact SD-JWT with disclosures>","demo":true}]
```

For `ldp_vc`, `raw` is a JSON object, not a serialized JSON string. No credential deletion endpoint is included in the selected mock contract.

## 3. History

### GET `/api/history`

Optional query parameter `type` (string, exact match), e.g. `?type=credential_received` or `?type=presentation_sent`. Omit for all events. No body. Returns `HistoryEvent[]`, newest first. No limit/offset parameters are implemented.

```json
[{"id":"event-1","type":"credential_received","event":"Credential received","timestamp":"2026-01-01T12:00:00Z","credentialId":"employee-1","offerId":"welcome"}]
```

Presentation events include `presentationId`, `recipient`, `sharedClaims` and `selections`.

## 4. Credential offers

### GET `/api/offers`

No parameters/body. Returns `Offer[]`, including processed offers.

### GET `/api/offers/{id}`

Required path parameter `id` (offer ID). No query/body. Returns `Offer`; 404 if unknown.

### POST `/api/offers/{id}/accept`

Required offer ID; no query parameters. Body `{}`. Returns updated `Offer` with `status: "accepted"` and a `receipt` event. The mock stores the credential and adds a `credential_received` history event. Unknown ID: 404; status other than `received`: 409. Production must perform real retrieval and validation before recording success; the mock does not implement transaction-code/PIN input or a full OID4VCI exchange.

### POST `/api/offers/{id}/deny`

Required offer ID; body `{}`; no query parameters. Returns updated `Offer` with `status: "denied"`. Unknown ID: 404; already processed: 409. No history event is created by the mock.

## 5. Presentation requests

### GET `/api/presentations`

No parameters/body. Returns `Presentation[]`, including completed and rejected requests.

### POST `/api/presentations`

No path/query parameters. Import body:

```json
{"url":"openid4vp://authorize?request_uri=https%3A%2F%2Fwallet.example%2Fapi%2Frequests%2Fpresentation%2Femployment","consentMode":"manual"}
```

Returns HTTP 201 and a new `Presentation` with status `pending`. The mock requires manual consent when URL is supplied, accepts only locally generated `openid4vp:` request URIs matching its configured origin, and copies the source profile into a new request. Invalid URL or consent mode: 400; unknown source: 404. The mock also accepts a demo-generation body with optional `profile` (`combined` or default `employment`); that generator is not a production requirement. Production import must validate actual authorization requests, preserve their protocol context and enforce safe URI retrieval. It must not manufacture the verifier identity, nonce or query as the mock does.

### GET `/api/presentations/{id}`

Required presentation ID; no query/body. Returns `Presentation`; 404 if unknown.

### GET `/api/presentations/{id}/candidates`

Required presentation ID; no query/body. Returns the following structure for pending requests; 404 if unknown, 409 if not pending.

```ts
interface DisclosureOption {
  id: string; path: string[]; disclosure: string; value: unknown; required: boolean;
}
interface Candidate {
  data: RawCredential; type: Format;
  display: {name: string; issuer: string}; claims: Claims;
  disclosureOptions: DisclosureOption[]; selectiveDisclosure: boolean;
}
interface CandidateResponse {
  dcqlQuery: {
    credentials: Array<{id: string; format: Format; multiple?: boolean;
      meta?: Record<string, unknown>; claims: Array<{id: string; path: string[]}>;
      claim_sets?: string[][]}>;
    credential_sets: Array<{options: string[][]}>;
  };
  candidates: Array<{id: string; format: Format; credentials: Record<string, Candidate>}>;
  combinations: string[][];
  suggestedSelection: {selections: Selection[]};
  selectionVersion: number; selectionSource: string; presentationId: string;
}
```

The mock returns `selectionVersion: 1`, `selectionSource: "mock-extension"`. Each candidate group is keyed by query ID; its credentials map is keyed by credential ID. `combinations` lists satisfiable query-ID combinations. The suggested selection chooses a minimal combination and required disclosures; it is not consent. `ldp_vc` has `selectiveDisclosure: false` and requires an empty disclosures array on approval.

Example query fragment:

```json
{"credentials":[{"id":"employment","multiple":true,"format":"dc+sd-jwt","meta":{"vct_values":["urn:demo:employee"]},"claims":[{"id":"first","path":["Vorname"]},{"id":"org","path":["Organisation"]},{"id":"last","path":["Nachname"]}],"claim_sets":[["first","org"],["first","org","last"]]}],"credential_sets":[{"options":[["employment"]]}]}
```

The mock supports illustrative DCQL profiles only; its candidate filter checks format and required claim presence, not all DCQL constraints (including VCT metadata). Production must implement complete applicable matching.

### POST `/api/presentations/{id}/approve`

Required presentation ID; no query parameters. Body:

```json
{"presentationId":"employment","approved":true,"selections":[{"queryId":"employment","credentialId":"employee-1","disclosures":["Vorname","Organisation"]}]}
```

`approved` must be true; `selections` must be nonempty. `presentationId` is optional but must match the path when supplied. Each selection requires query ID, credential ID and a disclosure array using disclosure strings, not claim IDs. The server validates candidates, duplicate selections/disclosures, multiple-credential permission, required claim sets and valid query combinations. LDP VC requires `[]` and shares the full credential.

Returns updated `Presentation` with `status: "completed"`, `response`, `sharedClaims`, `selections` and `receipt`. Unknown ID: 404; not pending: 409; invalid selection: 422. Adds a `presentation_sent` event. Mock approval builds a simulated VP response; it does not perform a real verifier submission. Production must use real holder binding/signing and verifier communication, and define completion semantics accordingly.

### POST `/api/presentations/{id}/reject`

Required presentation ID; body `{}`; no query parameters. Returns updated `Presentation` with `status: "rejected"`. Unknown ID: 404; not pending: 409. No history event in mock.

### GET `/api/presentations/{id}/response`

Required presentation ID; no query/body. Returns `PresentationResponse`; 404 if request is unknown or response not yet available.

Example (token abbreviated):

```json
{"vp_token":{"employment":["<SD-JWT presentation with key binding>"]},"state":"employment","nonce":"example-nonce","selections":[{"queryId":"employment","credentialId":"employee-1","disclosures":["Vorname","Organisation"]}],"sharedClaims":{"employment":{"employee-1":{"Vorname":"Alex","Organisation":"Beispiel GmbH"}}},"demo":true,"transactionId":"example-transaction"}
```

## 6. Deep links

### POST `/api/links/resolve`

No path/query parameters. Body `{"uri":"openid-credential-offer://?credential_offer_uri=..."}` or an `openid4vp:` URL. The mock accepts its own same-origin redirect links and demo import wrappers as well. Returns `{"path":"/de/demo/offer/welcome"}` or a corresponding presentation path. The returned route is hardcoded to German in the mock. Invalid/unsupported/foreign link: 400; unknown local resource: 404. The mock resolves existing local records only; external offer import is not implemented by this endpoint. Production must define how external offers are ingested, validate URLs against SSRF and redirect risks, and map to actual wallet routes.

## Proposed XFSC ownership

| Area | Suggested responsibility |
|---|---|
| Configuration | Account Service, persistent user preferences |
| History | Account Service or event/audit component |
| Credentials | Credential Storage Service via Account Service |
| Offers | Account Service orchestration and OID4VCI Credential Retrieval Service |
| Presentations | Account Service orchestration, holder-side OID4VP/DCQL matching, storage and signing components |
| Links | Account Service or dedicated wallet import adapter |

These are proposed responsibilities, not verified downstream REST mappings. Keep user consent, tenant isolation and credential ownership enforced server-side. Avoid exposing raw credentials and disclosed claims in application logs. Persist workflow state and make concurrent accept/approve operations safe against duplicate execution.

## Scope and implementation gaps

Only the 16 operations above are required by this selected contract. The mock also contains test-only authentication, QR rendering, offer generation, issuer simulation, public request/redirect routes, a legacy confirmation operation and holder-route aliases; none is required as an Account Service endpoint here. Public protocol endpoints may still be needed in the respective protocol components. Keycloak replaces mock authentication. The demo uses in-memory state, illustrative SD-JWT HMAC signatures and invalid placeholder LDP proofs; none is suitable for production. The production UI must be migrated to the selected routes and tested with the updated Keycloak adapter. No runtime or downstream integration test was performed for this documentation.

### Wallet link import

Use `/de/wallet/import?uri=<percent-encoded-openid-link>` (or `/en/wallet/import`). Direct query parameters on wallet pages are also recognized. Authentication precedes the confirmation dialog. Offers are submitted only after confirmation. Presentation links are stored as per-account, per-tab drafts, not sent to the verifier. The supplied verification service has no authenticated account-bound import endpoint; its public `/presentation/authorize` redirects and creates an unassigned record. Do not expose its assign route without ownership validation. No proof submission or automatic credential sharing is enabled by this change. Browser custom scheme registration is not included; configure verifier/issuer HTTPS wallet links explicitly. VCT metadata is fetched in the browser with integrity checks where provided; issuer CORS and HTTPS remain required.

### Presentation disclosure selection

The production consent page preselects requested top-level SD-JWT claim names and sends them as `selections[].disclosures`. It blocks missing claims, empty SD-JWT frames and unsupported nested/array paths. Required credential combinations must be complete. This is a conservative UI-only implementation: claim sets, nested paths and optional per-claim selection need further support; the server must independently enforce consent and validate the resulting disclosures. The signer API documents attribute-name frames; deployed SD-JWT filtering semantics still require an integration test.

Focused tests: `tsc --strict --target ES2020 --module commonjs --outDir /tmp/disclosure-test src/service/credentials/disclosureSelection.ts && DISCLOSURE_MODULE=/tmp/disclosure-test/disclosureSelection.js node --test tests/disclosureSelection.test.cjs`.
