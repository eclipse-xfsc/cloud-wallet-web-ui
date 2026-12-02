# Cloud Web UI Helm chart

Deploys the frontend Deployment and Service only. Tenant Gateway routes and TLS are managed by the PCM tenant chart.

## Runtime configuration

The ApplicationSet supplies `global.domain` and `global.tenantId`. The chart derives `KEYCLOAK_AUTH_URL=https://auth.<domain>` and `KEYCLOAK_REALM=<tenantId>`. `KEYCLOAK_CLIENT_ID` defaults to `wallet-web`; `WALLET_API_URL` defaults to `/api` (same origin).

```sh
helm template wallet-a . --namespace pcm-cloud --set-string global.domain=dccuitl.de --set-string global.tenantId=demo-tenant2
```

Optional explicit overrides (also work without globals):

```yaml
keycloak:
  authUrl: https://identity.example.org
  realm: external-realm
  clientId: wallet-web
api:
  url: /api
```

`keycloak.subdomain` defaults to `auth`. Missing globals without corresponding overrides fail rendering. Do not set generated or obsolete URL variables through `env`. No `.env.production` is needed; the image reads runtime configuration through dynamic server layouts. For a wrapper chart put globals at the wrapper root and overrides under the dependency alias.

Update the deployed chart dependency/package to this version; an older chart will still render its old environment variables.
