# Credential rendering

The Nachweise/Credentials tab uses POST /api/credentials with the existing bearer token. SD-JWT disclosures are matched to their hashes recursively, including arrays. LDP VC JSON subjects are displayed without remote JSON-LD expansion. Decoding is not signature or status verification.

HTTPS VCT metadata is fetched directly by the browser without cookies, authorization headers, redirects or referrer. The metadata host must permit CORS. No server-side proxy is introduced. Browser requests still reveal the user's IP and credential type to the metadata host; hostname checks are not a complete private-network defense. Metadata is cached in memory for five minutes. Integrity is checked when supplied. Inheritance is bounded to five documents. Simple rendering supports hex colors and passive SVG logos; SVG templates support a restricted geometry/text subset and local {{claim.path}} text substitution (not a complete implementation of standardized SVG template processing). Unsupported metadata falls back to generic cards. No remote markup is inserted into the page DOM. LDP VC custom rendering metadata and raster logos are not implemented.

The full Next.js build and browser integration must be tested with installed dependencies. Independent TypeScript modules were compiled and decoder smoke tests run.
