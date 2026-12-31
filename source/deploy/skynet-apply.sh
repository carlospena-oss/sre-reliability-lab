#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" != '--apply' ]]; then echo 'First run bash deploy/skynet-preflight.sh; review capacity and rerun with --apply if approved.'; exit 1; fi
if command -v kubectl >/dev/null; then K=(kubectl); elif command -v k3s >/dev/null; then K=(sudo k3s kubectl); else exit 1; fi
ns=reliability-lab
if "${K[@]}" get namespace "$ns" >/dev/null 2>&1; then echo 'Namespace already exists; stop rather than overwrite a previous deployment.'; exit 1; fi
if ! "${K[@]}" get storageclass -o jsonpath='{range .items[*]}{.metadata.annotations.storageclass\.kubernetes\.io/is-default-class}{"\n"}{end}' | grep -qx true; then echo 'No default storage class: stop before creating resources.'; exit 1; fi
command -v openssl >/dev/null
"${K[@]}" create namespace "$ns"
# No secret value is printed or committed. Temporary variable contents are used only in private cluster secret.
umask 077
tmp=$(mktemp)
trap 'rm -f -- "$tmp"' EXIT
for key in DEMO_TOKEN ADMIN_TOKEN OPS_TOKEN WEBHOOK_TOKEN; do printf '%s=%s\n' "$key" "$(openssl rand -hex 24)" >> "$tmp"; done
"${K[@]}" -n "$ns" create secret generic lab-secrets --from-env-file="$tmp"
"${K[@]}" -n "$ns" create configmap lab-code --from-file=server.mjs=app/server.mjs --from-file=email-auth.mjs=app/email-auth.mjs --from-file=index.html=web/index.html --from-file=incident.mjs=ops/server.mjs --from-file=console.html=ops/console.html --from-file=probe.mjs=scripts/local-probe.mjs
"${K[@]}" apply --dry-run=server -f k8s/skynet-lite.yaml >/dev/null
"${K[@]}" apply -f k8s/skynet-lite.yaml
for name in checkout incident-hub synthetic-probe; do "${K[@]}" -n "$ns" rollout status deployment/"$name" --timeout=180s; done
"${K[@]}" -n "$ns" get pods,svc,pvc
echo 'For private access: kubectl -n reliability-lab port-forward svc/checkout 8080:8080 --address 127.0.0.1'
echo 'Review Prometheus selectors separately before applying ServiceMonitor; do not replace existing Victoria monitoring.'
