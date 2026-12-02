{{- define "wallet.hostname" -}}
{{- printf "wallet.%s.%s" (required "global.tenantId is required" .Values.global.tenantId) (required "global.domain is required" .Values.global.domain) -}}
{{- end -}}
{{- define "wallet.name" -}}{{ printf "%s-web-ui" .Release.Name | trunc 44 | trimSuffix "-" }}{{- end -}}
{{- define "wallet.gatewayName" -}}{{ required "gateway.name is required" .Values.gateway.name }}{{- end -}}
{{- define "wallet.gatewayNamespace" -}}{{ required "gateway.namespace is required" .Values.gateway.namespace }}{{- end -}}
{{- define "wallet.tlsSecret" -}}{{ default (printf "%s-tls" (include "wallet.name" .)) .Values.certificate.secretName }}{{- end -}}
{{- define "wallet.labels" -}}
app.kubernetes.io/name: web-ui
app.kubernetes.io/instance: {{ .Release.Name | quote }}
{{- end -}}
{{- define "wallet.listenerSetName" -}}{{ include "wallet.name" . }}-listeners{{- end -}}

{{- define "wallet.keycloakAuthUrl" -}}
{{- if .Values.keycloak.authUrl -}}
{{- .Values.keycloak.authUrl -}}
{{- else -}}
{{- printf "https://%s.%s" (.Values.keycloak.subdomain | default "auth") (required "global.domain or keycloak.authUrl is required" .Values.global.domain) -}}
{{- end -}}
{{- end -}}
{{- define "wallet.keycloakRealm" -}}
{{- if .Values.keycloak.realm -}}
{{- .Values.keycloak.realm -}}
{{- else -}}
{{- required "global.tenantId or keycloak.realm is required" .Values.global.tenantId -}}
{{- end -}}
{{- end -}}

{{- define "web-ui.apiUrl" -}}
{{- if .Values.api.url -}}
{{- .Values.api.url -}}
{{- else -}}
{{- printf "https://wallet.%s.%s/api"
    (required "global.tenantId is required" .Values.global.tenantId)
    (required "global.domain is required" .Values.global.domain)
-}}
{{- end -}}
{{- end -}}