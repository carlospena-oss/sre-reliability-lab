# Reliability Lab — Carlos E. Peña Villegas

**Portfolio SRE / Service Reliability Management** · MVP v0.1 · 2026-12-30

An end-to-end demonstration of reliability engineering for a synthetic payment-style checkout. It builds on Carlos's background leading SOC/NOC, incident management, observability, service continuity, cost optimization and the local AI project. All data is artificial; no real payment transaction or employer data is used. The storefront requires a demo bearer token to place a synthetic order. The admin fault capability requires a separate token and clears automatically after at most ten minutes.

## Architecture

```mermaid
flowchart LR
  U[Visitor] --> TLS[Caddy HTTPS allowlist]
  TLS --> API[Checkout API]
  S[Synthetic traffic] --> API
  API --> P[Prometheus / RED]
  API --> L[Structured logs / Alloy / Loki]
  API --> T[OTLP / Tempo]
  B[Blackbox exporter] --> API
  B --> P
  P --> G[Grafana]
  L --> G
  T --> G
  P --> AM[Alertmanager]
  AM --> H[Incident Hub / SQLite]
  Z[Zabbix] -. event adapter .-> H
  PF[Pandora FMS / separate node] -. event adapter .-> H
  H --> K[Incident timeline / KPIs]
  H -. operator-driven API .-> GLPI[GLPI tickets / CMDB]
  GLPI -. CI relationships .-> API
```

## What is implemented versus planned

| Layer | Deliverable | Status |
|---|---|---|
| Service | Node HTTP checkout, authenticated request, trace ID, metrics, fault injection, UI, synthetic traffic | Local integration test passed |
| Cloud-native monitoring | Prometheus recording rules and alerts, Alertmanager, Blackbox, Grafana dashboard, Loki, Alloy, Tempo, node exporter | Compose/config supplied; container run pending |
| Incident operations | Authenticated persistent SQLite webhook, deduplication by fingerprint, recovery, ack, escalation event, timeline, MTTA/MTTR, catalog API | Local integration test passed; escalation delivery simulated |
| Zabbix 7 LTS | PostgreSQL, server, web containers; integration adapter | Optional profile; web configuration pending |
| Pandora FMS / Pandora Open | Official upstream Docker bootstrap, event adapter | Separate private x86 node; deployment and version/architecture check pending |
| ITSM / CMDB | GLPI and MariaDB optional profile; manual CI seed, GLPI ticket bridge | Configuration/API test pending; native catalog is a demo fallback, not a full CMDB |
| Kubernetes | K3s manifest: Deployment, probes, limits, Service, HPA, PDB, ServiceMonitor and PrometheusRule, Helm values | YAML authored; cluster validation pending; this path covers checkout/prometheus and is independent of full Compose |
| CI / recovery | GitHub Actions, Node test, compose validation and build, incident backup script | Node test ran locally; CI and restore exercise pending |

## Quick start: Linux x86_64 or ARM64 after checking image manifests

For the no-cloud hybrid approach, first see `docs/HYBRID.md`. The native lab can run on Node.js 24 without Docker, and `portfolio/` contains the public static SRE portfolio. The full observability and ITSM stack continues to require a container host.

Requirements: Ubuntu 24.04 VM (or Linux dev host), Docker Engine + Compose v2, Node 24, SSH. For a Windows development machine, install WSL2/Docker Desktop separately if eligible, or use a Linux VM. This workspace has Node but not Docker or WSL; no container or cloud deployment has been executed.

1. Install Docker and Node 24 from trusted distribution/official packages. See https://docs.docker.com/engine/install/ubuntu/.
2. From the repository root:
   ```bash
   node --test tests/lab.test.mjs
   node scripts/init-env.mjs
   docker compose config --quiet
   docker compose up -d --build
   docker compose ps
   ```
3. From your workstation, tunnel private services through SSH (restrict SSH to your IP, use key authentication):
   ```bash
   ssh -L 8080:127.0.0.1:8080 -L 3000:127.0.0.1:3000 \
       -L 8090:127.0.0.1:8090 -L 9090:127.0.0.1:9090 \
       -L 9093:127.0.0.1:9093 -L 8082:127.0.0.1:8082 \
       -L 8083:127.0.0.1:8083 ubuntu@VM_IP
   ```
4. Open `http://localhost:8080` (portal), `http://localhost:3000` (Grafana, user `admin`, password in `.env`), `http://localhost:9090` (Prometheus), `http://localhost:9093` (Alertmanager). The incident hub is a private JSON API. Enter the demo token from `.env` only in the lab portal. Do not paste secrets into screenshots or GitHub.
5. Enable the Linux host exporter if desired: `docker compose --profile host up -d`. Its target will show DOWN until this profile is enabled; host profile uses a read-only host mount and host PID namespace; assess exposure before use.

### Live demo (10 minutes)
Wait until metrics populate (at least two scrapes). On the host:
```bash
node scripts/fault.mjs error 120
# Wait until the alert fires (45s + evaluation/group wait, rolling-window dependent)
node scripts/incidents.mjs incidents
# Substitute actual incident ID, for example:
node scripts/incidents.mjs incidents/1 ack Carlos
node scripts/fault.mjs normal 1
# Recovery depends on previous errors leaving the 5-minute window.
node scripts/incidents.mjs incidents/1
node scripts/incidents.mjs kpis
node scripts/incidents.mjs cmdb
```
Repeat `slow 120` for latency. Compare HTTP 503 / slow responses, trace IDs and Grafana Explore. Test endpoint outage privately by stopping checkout and restoring it. For a 30-day SLO, show observed data, not fabricated historical results. `docs/OPERATIONS.md` defines the SLO, incident model, runbooks, production readiness and postmortem.

## Enterprise monitoring & ITSM profiles

```bash
docker compose --profile zabbix --profile itsm up -d
docker compose ps
```

- **Zabbix:** `http://localhost:8082` via SSH, change default Admin password immediately. Create host `checkout` and web scenario for `http://checkout:8080/healthz` (200), 1 min interval. Trigger on failed scenario. Configure webhook/action with a stable problem/recovery key and bearer header, or run the adapter below from an authorized trusted executor. The Prometheus alert remains the authoritative SLO signal; Zabbix demonstrates traditional monitoring and independent availability/escalation.
- **GLPI:** `http://localhost:8083` via SSH. Complete web initialization with database `glpi-db`, username `glpi`, password from `.env`; change all defaults. Review upstream supported image releases and patch to supported version before exposing anything. Create entities Reliability Lab / Infrastructure; inventory a server VM-001, application CI-001 checkout, business service SVC-001 and link dependencies and ownership. Configure incident/request categories, SEV priorities, SLA, groups, assets, problem/change and knowledge base. `docs/cmdb.csv` is a proposed seed list for manual entry, not an automated GLPI import.
- **GLPI API bridge:** after enabling legacy REST API on a least privilege account, set environment variables `GLPI_API_URL` (e.g. `http://127.0.0.1:8083/apirest.php`), `GLPI_APP_TOKEN`, `GLPI_USER_TOKEN`, `OPS_TOKEN`. Run `node integrations/glpi-ticket.mjs 1` once for an existing incident. Confirm the ticket in GLPI and link to service CI. If creation succeeds but external link fails, manually link the returned ID using `node scripts/incidents.mjs incidents/1 ticket GLPI-123`. No automatic bidirectional sync or retries are claimed.
- **Pandora FMS:** separate private amd64 VM recommended. Read https://github.com/pandorafms/pandora-open and check license, supported versions, image architecture and required resources. Run `bash deploy/pandora-install.sh`, inspect upstream Compose (pin release before execution), restrict all ports to authorized/private networks and follow printed start command. Configure HTTP synthetic module for checkout through private VPN or public HTTPS `/healthz`, alert critical and recover; integration contract below. Do not enable public admin console.

**Integration contract:** trusted executor with Node 24, private access to the hub, secret `WEBHOOK_TOKEN` and `HUB_URL`. Example:
```bash
node integrations/monitor-event.mjs zabbix checkout-http firing checkout warning 'Web probe failed'
node integrations/monitor-event.mjs zabbix checkout-http resolved checkout warning 'Web probe recovered'
```
Same for `pandora`. This adapter has not been exercised against vendor installations; configure Zabbix/Pandora actions using supported mechanisms and test both event states. Use the same key for both. No cross-source incident correlation is implemented: separate fingerprints create separate incident records; avoid redundant paging by classification.

## Deployment and cost: cloud VM, private operations, public portfolio

**Preferred cost ceiling: $0 initially.** Oracle Cloud Always Free currently documents 2 OCPU / 12 GB ARM Ampere A1 and 200 GB total block volume capacity, subject to eligibility and regional capacity. Older advice about 4 OCPU / 24 GB is stale. Idle instances can be reclaimed; capacity may be unavailable. Start with core only. Confirm exact applicable allowance and resources in console before provisioning; never upgrade/allocate paid capacity without approval. Cloud account, VM, SSH key, available region, public domain and billing controls are not yet configured.

| Profile | Estimated VM target (not benchmarked) | Budget |
|---|---|---|
| Core Compose | 2 vCPU / 6–8 GB RAM, 50 GB SSD | $0 on eligible OCI; or compare current VM quotes |
| Core + Zabbix + GLPI | 4 vCPU / 12–16 GB RAM, 80 GB SSD | Run selectively if free tier permits; monitor memory/swap and disk |
| Full lab incl. separate Pandora | 4+ vCPU / 16–24 GB total, 100 GB+ | Prefer on-demand x86 second node / local home lab; quote before provisioning |

Costs are planning assumptions, not invoices. Domain, backups, IP, bandwidth or paid services may cost extra; budget alerts are not hard caps. Hetzner cost-optimized x86 is a fallback if available; verify current regional pricing and tax at checkout. No credit card resources have been provisioned.

Preflight on selected VM: `uname -m`; `docker compose config --images`; inspect each image manifest with `docker buildx imagetools inspect IMAGE`. Resolve architecture gaps before starting. Keep optional x86 tools on a separate VM or stop them; never emulate a heavy stack on the 2-OCPU free node. Measure `docker stats`, free RAM, disk, CPU, network, log volume and Grafana query performance. Review image releases and security, pin tested digests; Zabbix tags currently follow 7.0 LTS, not immutable digests. Use data volumes, rotation and retention. Configure Docker daemon log rotation (`max-size=10m`, `max-file=3`) before running long-term.

**Public edge:** install Caddy on Linux host, point a domain/subdomain A/AAAA to VM, use `deploy/Caddyfile.example` with `PUBLIC_DOMAIN` set in Caddy's service environment. Expose inbound 80/443 only publicly, SSH only from approved IP. Everything else via tunnel/private network. Verify `https://DOMAIN/metrics`, `/admin/fault` and `/readyz` return 404 from public edge while requests still work through private SSH. For recruiter use, publish public portal plus sanitized screenshots; provide demo token selectively, apply rate limiting/WAF before public checkout POST is advertised. Never expose private Grafana, Alertmanager or Ops APIs. Keep VM patched, backups off-host/encrypted, volumes monitored, and discard synthetic data only after export.

## Kubernetes track (separate from Compose)

On a Linux/K3s node with enough capacity, install K3s and Helm from their official guides. One node does NOT provide infrastructure HA. Build and transfer app image into containerd on every eligible node:
```bash
docker build -t reliability-lab:local .
docker save reliability-lab:local | sudo k3s ctr images import -
kubectl create namespace reliability-lab
kubectl -n reliability-lab create secret generic checkout-secrets \
  --from-literal=DEMO_TOKEN="$(openssl rand -hex 24)" \
  --from-literal=ADMIN_TOKEN="$(openssl rand -hex 24)"
kubectl apply -f k8s/checkout.yaml
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
# Select and pin a tested chart version before deployment:
helm search repo prometheus-community/kube-prometheus-stack --versions | head
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --version YOUR_TESTED_CHART_VERSION -n monitoring --create-namespace -f k8s/values-monitoring.yaml
kubectl apply -f k8s/monitoring.yaml
kubectl -n reliability-lab port-forward svc/checkout 8080:8080
```
Fault state is per pod; for chaos drill port-forward an individual pod and use its admin token, or demonstrate `kubectl delete pod`, rolling update and scale. HPA needs metrics-server; two replicas protect pod failure, not VM outage. K8s manifests do not yet deploy the Incident Hub, Loki, Tempo, GLPI or Zabbix into Kubernetes; add sealed secrets, persistent storage, NetworkPolicy, alert receiver and GitOps in the next phase. Do not run both full tracks on a small VM simultaneously.

## Roadmap and portfolio positioning

1. **Week 1:** deploy core, capture functional evidence and baseline, review infrastructure cost and secure TLS.
2. **Week 2:** integrate GLPI, Zabbix, Pandora; configure notifications/on-call and exercise recovery. Establish RACI, CMDB, SLA, incident workflow and change gate.
3. **Week 3:** K3s / Helm / GitOps (Argo CD), IaC (OpenTofu), CI/CD build and vulnerability scanning (Trivy), k6 load testing, real burn-rate alerts. Treat IaC and GitOps as next-phase work, not delivered automation.
4. **Week 4:** backup/restore drill, actual MTTA/MTTR, cost and toil report, status page and English technical write-up. Demonstrate technical leadership and measurable risk reduction.
5. **AI extension:** local AI from Carlos's existing project via an authenticated private inference gateway; instrument tokens/sec, model-load latency, GPU VRAM, queue time, inference errors/cost and model availability; add privacy-safe automated incident summarization as an advisory tool, never unsupervised remediation. Keep proprietary data out of the demo. This is a planned extension, not live AI.

Portfolio headline: **Designed and implemented an end-to-end reliability lab for a synthetic transaction service, integrating SLO-driven observability, incident lifecycle automation, infrastructure monitoring and ITSM/CMDB, with a roadmap for cloud-native delivery and AI-assisted operations.** Do not claim cloud deployment, vendor integration or production availability until validated.

## Sources / design references
- OCI Always Free limits: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- Zabbix containers: https://github.com/zabbix/zabbix-docker
- Pandora Open: https://github.com/pandorafms/pandora-open
- GLPI official images: https://www.glpi-project.org/en/run-glpi-with-docker/
- K3s requirements: https://docs.k3s.io/installation/requirements
- Google SRE book: https://sre.google/sre-book/table-of-contents/
- Hetzner cost-optimized: https://www.hetzner.com/cloud/cost-optimized/

## v1.0 release additions
The newer public portfolio offers a multilingual isolated simulation and professional contact links. Native ops now persists automatic incident tickets, service requests, CI seed and simulated notification records. See docs/NATIVE-API.md. Optional email magic-link logic is tested locally with a mock delivery adapter, disabled by default; see docs/EMAIL-AUTH.md. Real email and public authenticated backend remain deployment gates. Study and interview preparation: docs/PORTFOLIO-GUIDE.md.
Run all tests with node --test tests/*.test.mjs. No vendor runtime, cloud VM, public live monitoring, actual paging or mail delivery has been claimed as verified.
