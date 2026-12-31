# Operating model / Service Reliability Management

## Service catalog, SLO and policies

| Service | Tier | Owner | SLI | Objective / 30 days |
|---|---|---|---|---|
| Checkout | 1 | Platform / SRE | 201 / (201 + 5xx), synthetic authenticated transactions | 99.9% |
| Checkout | 1 | Platform / SRE | successful order latency | 95% ≤ 500 ms |
| Incident Hub | 2 | Service Ops | HTTP health probe | 99.5% |

All targets are proposed, not observed results. Valid requests only; client errors excluded; missing traffic = unknown, not 100%. Synthetic traffic differs from real business traffic. A 99.9% time-based SLO allows ~43m12s downtime in 30 days; for request-based SLO the budget is 0.1% of eligible transactions. Measure long-window and short-window burn rate; demo alert at 5% is intentionally accelerated, not a production burn-rate alert. Upgrade: 14.4x on 1h+5m and 6x on 6h+30m windows once sufficient history exists.

## Severity and escalation

| Sev | Trigger | Ack target | Update cadence | Escalation |
|---|---|---|---|---|
| SEV1 | Core critical transaction unavailable | 5 min | 15 min | Incident Commander + service owner |
| SEV2 | Elevated errors or latency | 15 min | 30 min | Primary → secondary |
| SEV3 | Limited impact | 60 min | 2 h | Service owner |

Lab auto-escalation is a durable timeline event after 120 s; it does not send real SMS, phone or push. Teams, schedule, contacts and notification delivery must be configured before real on-call. Assign incident commander, technical lead, communications lead and scribe. Use severity assessment after initial alert; no false claim of staffing 24x7.

## RB-001: Checkout error / latency
1. Confirm alert fingerprint and incident; acknowledge. Check `/api/status`, RED dashboard, HTTP status, and recent deployments.
2. Grafana Explore Loki: `{service="checkout"} | json | status >= 500`; retrieve trace using `trace_id` and Tempo Explore. Check synthetic requests before declaring user impact.
3. If authorized fault exercise, clear it: `node scripts/fault.mjs normal 1`; otherwise identify cause before remediation. Preserve logs, do not automatically restart blindly.
4. Confirm 201 requests, normal latency, Alertmanager resolved event and Incident Hub timeline. Rolling windows may take several minutes. Do not manually close if alert still firing.
5. Link a GLPI incident, document impact, timeline, recovery, follow-up and report MTTA/MTTR. Escalate if unresolved after target.

## Production readiness gate
- SLO/SLI, dashboard and alert test; ownership and CI dependency relationships recorded in CMDB.
- Reproducible build, signed/reviewed changes, health checks, rollback and restore exercise.
- No public admin ports, protected secrets, TLS, non-root app, image vulnerability scan and patch review.
- Change window and risk classification; rollback criteria and incident communication.
- Error-budget policy: when exhausted, prioritize reliability work over discretionary feature deployment; security-critical fixes exempt after risk review.

## Postmortem template
Incident ID / date / service / severity / business impact / detection / timeline (UTC) / MTTD if ground truth exists / MTTA / MTTR / technical contributing factors / what worked / what failed / prevention actions / owner / due date / validation evidence. Blameless: focus on systems and decisions, not individual blame.

## Evidence checklist for interviews
- Screenshots of healthy dashboard, 503, Alertmanager firing, acknowledged incident/timeline, GLPI ticket & CI link, recovery and postmortem.
- Record observed request count, error ratio, p95, alert delay, actual MTTA/MTTR. No invented figures.
- Show `kubectl get pods`, failed pod replacement, rolling update and HPA status; two replicas on one node are not HA.
- Demonstrate Zabbix and Pandora from separate monitoring domains. Capture actual recovery notification and routing; avoid duplicate paging by keeping one authoritative SLO alert and secondary monitoring informational or fallback.
- Publish sanitized architecture and evidence, not credentials or private URLs. Include cost, toil, security, ADRs, and capacity measurements.
