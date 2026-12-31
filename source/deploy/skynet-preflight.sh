#!/usr/bin/env bash
set -euo pipefail
# Run on the existing Raspberry Pi, using your usual authorized Kubernetes account.
if command -v kubectl >/dev/null; then K=(kubectl); elif command -v k3s >/dev/null; then K=(sudo k3s kubectl); else echo 'No Kubernetes CLI found.'; exit 1; fi
"${K[@]}" get nodes -o wide
"${K[@]}" top nodes || echo 'Metrics API unavailable: review Grafana before applying.'
"${K[@]}" get storageclass
"${K[@]}" get pods -A --field-selector=status.phase!=Running,status.phase!=Succeeded
"${K[@]}" get prometheus -A -o custom-columns='NAMESPACE:.metadata.namespace,NAME:.metadata.name,MONITOR_SELECTOR:.spec.serviceMonitorSelector,NAMESPACE_SELECTOR:.spec.serviceMonitorNamespaceSelector,RULE_SELECTOR:.spec.ruleSelector' || true
"${K[@]}" get namespace reliability-lab --ignore-not-found
df -h /; free -h
echo 'Read-only preflight completed. Review free capacity, existing namespace, storage and Prometheus selectors. No resources changed.'
