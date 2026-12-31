# Reliability Lab — Guía técnica y preparación SRE Manager
Carlos Eduardo Peña Villegas | v1.0 | Proyecto independiente de portafolio
LinkedIn: https://www.linkedin.com/in/carlose-pena

## 1. Presentación ejecutiva
Reliability Lab es un laboratorio de ingeniería de confiabilidad para un servicio sintético de checkout. Integra las prácticas de SRE y gestión de operaciones: instrumentación, análisis de señales, ciclo de incidentes, gestión de solicitudes, inventario de dependencias y gobierno del servicio. El objetivo de esta demostración no es replicar una empresa ni mostrar números inventados. La evidencia de pruebas locales es real y está separada de la simulación interactiva pública. Las herramientas de terceros dependen de su despliegue y validación en un host Linux.

### Pitch de 60 segundos (ES)
Tengo experiencia construyendo y liderando operaciones NOC/SOC, gestión de incidentes críticos, continuidad y observabilidad. Diseñé Reliability Lab para convertir esa experiencia en prácticas tangibles de SRE: un servicio transaccional sintético instrumentado, objetivos de disponibilidad y latencia, un flujo de detección, reconocimiento y recuperación, tickets persistentes y un catálogo de dependencias. El portafolio muestra evidencia local reproducible y una arquitectura cloud-native preparada para validación. Mi enfoque como manager es hacer visible el riesgo, reducir el trabajo repetitivo, coordinar propietarios de servicios y medir resultados, sin confundir una demostración con una garantía de producción.

### Pitch (EN)
I have experience building and leading NOC/SOC operations, major incident management, continuity and observability. I designed Reliability Lab to turn that experience into tangible SRE practices: an instrumented synthetic transaction service, availability and latency objectives, an incident detection, acknowledgement and recovery workflow, persistent tickets and a service dependency catalog. The portfolio includes reproducible local evidence and a cloud-native architecture ready for deployment validation. My management focus is to make risk visible, reduce toil, establish service ownership and measure outcomes without overstating lab results.

### Pitch (PT-BR)
Tenho experiência na criação e liderança de operações NOC/SOC, gestão de incidentes críticos, continuidade e observabilidade. Desenvolvi o Reliability Lab para transformar essa experiência em práticas tangíveis de SRE: um serviço transacional sintético instrumentado, metas de disponibilidade e latência, fluxo de detecção, reconhecimento e recuperação de incidentes, chamados persistentes e catálogo de dependências. O portfólio apresenta evidências locais reproduzíveis e arquitetura cloud native preparada para validação em implantação. Meu foco como gestor é tornar riscos visíveis, reduzir trabalho repetitivo, definir responsabilidades e medir resultados sem exagerar a evidência do laboratório.

## 2. Architecture decision records (ADR)
| ADR | Decision | Rationale / trade-off |
| --- | --- | --- |
| 001 | Public static site, private runtime | Free hosting and low attack surface; public examples are simulation, not live telemetry |
| 002 | Synthetic workload, no customer data | Reproducible failures and no employer or payment data; no production performance claims |
| 003 | Node.js + SQLite native baseline | Simple, portable single-node validation; no horizontal write HA |
| 004 | Prometheus, Grafana, Loki, Tempo, Alloy, Alertmanager | Open observability stack with unified correlation; operational complexity and retention cost |
| 005 | Zabbix and Pandora independent | Complement SLO-driven monitoring and legacy infrastructure; avoid redundant pages |
| 006 | Incident Hub + GLPI | Hub implements deduplication, tickets and status; GLPI is enterprise ITSM/CMDB target, separate validation |
| 007 | Compose first, K3s separate | Cheap initial rollout; Kubernetes learning path, one node not HA |
| 008 | Email magic link optional | No password database; real delivery, TLS, rate limits, privacy and abuse review are release gates |

## 3. Service owner and golden signals
- Service: SVC-001 Checkout API, Tier 1, owner Platform/SRE; dependencies CI-001 runtime, CI-002 host.
- Traffic: eligible orders per second. Errors: HTTP 5xx / (201 + 5xx). Latency: p95 successful checkout duration. Saturation: CPU, memory, disk and queue pressure.
- RED = rate, errors, duration; USE = utilization, saturation, errors for infrastructure.
- /healthz proves process responds, not transaction success. /readyz checks ability to serve; meaningful readiness should check critical dependencies. Synthetic actual POST exercises the transaction. Blackbox checks HTTP from another perspective.
- Tracing: trace ID across logs/spans; correlate HTTP 503 with event and timeline. No sensitive fields or request payloads in telemetry.
- Prometheus scrape vs push, counters (monotonic), gauges (current value), histogram buckets, labels/cardinality. Grafana dashboards are visualization, not primary data store. Loki stores/query logs by labels; Tempo stores traces; Alloy collects/routes telemetry. Alertmanager groups, deduplicates, inhibits and routes alerts.
- Zabbix: hosts, items, triggers, actions, templates, web scenarios, agents/proxies. Pandora FMS: agents, modules, events, policies, consoles. GLPI: entities, inventory, assets/CI, tickets, profiles, SLA and knowledge base. The lab's native SQLite catalog and ticket workflow are not a substitute for vendor validation.

## 4. SLO / SLI / SLA / error budget
SLI (indicator): numerical observation. SLO (objective): target over a defined measurement window. SLA (agreement): external commitment and consequences; do not call internal SLO an SLA.
Availability SLI = successful eligible requests / all eligible requests, with 4xx intentionally excluded. If zero eligible traffic, report unknown. Target 99.9% over 30 days. With 1,000,000 eligible requests, budget 1,000 failures. 200 failures consumes 20% of the budget, not 20% downtime. Time-based 99.9% over 30 days gives 43m12s downtime, which is a DIFFERENT SLI.
Latency SLO: at least 95% of successful orders within 500 ms (measure fraction <= 0.5 sec); p95 is an operational proxy. Report sample size; a percentile is not an average.
Burn rate = observed bad fraction / allowed bad fraction. Example 1% errors against 0.1% budget = 10x. For a 30-day window, 14.4x for one hour consumes about 2% of error budget; 6x for six hours uses 5%. Use multi-window conditions to reduce noise (1h and 5m; 6h and 30m), enough eligible traffic and appropriate alert routing. The configured 5% short-window drill alert is purposely simplified and NOT equivalent to a production SLO policy.
Error budget policy: if burning rapidly, pause discretionary feature rollout, assign reliability work and coordinate security-critical exceptions. SLO negotiation is cross-functional, not unilateral.

## 5. Incident response, on-call and ITSM
Signal → alert → incident → ack → investigate → mitigate → validate recovery → resolve → review → action items.
- MTTD: onset to detection (requires known onset). MTTA: detection to acknowledgement. MTTR: mean time to restore (specify detection-to-restoration vs onset-to-restoration); report medians and p90 across enough incidents. MTBF is time between failures, defined for consistent failure boundaries; not simple inverse of aggregate alerts.
- Deduplication: same stable fingerprint updates active incident. Correlation: different signals map to root incident (not implemented across all sources). Noise reduction: grouping, inhibition, maintenance windows and thresholds. Idempotency: retries do not multiply active tickets. Flapping: repeated transitions; suppress based on policy, never indiscriminately.
- Incident Commander: coordinates, not necessarily technical fixer; technical lead diagnoses, comms lead updates stakeholders, scribe captures timeline, owner validates service recovery. SEV is impact/urgency; priority is work ordering. Escalation technical vs informational.
- Primary and fallback simulated pages are persistent notification records; no SMS, call or push claim. A real rota needs schedules, coverage, escalation, delivery confirmations, incident acknowledgement, holiday handling and tested fallback.
- Ticket: incident is unplanned interruption; service request is standard fulfillment; problem is underlying cause; change is controlled service modification. CMDB relates configuration items, owners, dependencies and criticality; not simply hardware inventory. The native lab implements service requests and incident tickets with audit events. GLPI integration bridge creates/links external tickets after setup.
- Incident communication template: SEV / affected service / customer impact / mitigation / next update / owner. No speculative ETA. Postmortem is blameless and focuses on systemic factors, actions, due dates and follow-through.

## 6. Cloud native / engineering
Container: packaged process, namespaces/cgroups; image immutable artifact; registry versioned image store. Docker Compose orchestrates a single host. Kubernetes desired state is reconciled by controllers; Pod smallest workload unit; Deployment replica/rollout; Service stable access; Ingress/Gateway HTTP routing; namespace logical isolation, not a full security boundary; ConfigMap nonsecret config; Secret needs encryption and RBAC. PVC durable volume; readiness gates traffic, liveness restarts, startup delays checks. HPA adjusts replicas from metrics; PDB limits voluntary disruptions (not outages); request vs limit controls scheduling vs cap; eviction from resource pressure. Node failure is not solved by two pods on the same host.
GitOps = declarative desired state in Git plus reconciliation (Argo CD/Flux), not simply storing YAML. IaC = version-controlled infrastructure with plan/apply, state and drift (OpenTofu/Terraform). CI validates tests/scans; CD releases immutable versions with approval gates and rollback. Canary/blue-green reduce change risk. DORA: deployment frequency, change lead time, failed deployment recovery time, change fail rate, deployment rework rate; definitions and metrics should stay consistent.
OpenTelemetry traces, metrics, logs and context propagation; telemetry collector can route without coupling app to one vendor. GitHub Actions validates source archive; Pages builds static output. Runtime deployment needs dedicated infrastructure. 
Resilience: fault injection controlled, blast radius bounded, abort criteria and rollback explicit. Chaos experiment hypothesis before injecting. DR: RTO target time to restore, RPO acceptable data-loss interval. Backups must be restored and tested, not just created. HA handles failures within defined assumptions, DR broader recovery.

## 7. Security, privacy and FinOps
Least privilege, RBAC, secrets outside repository, short-lived credentials, TLS, rate limiting, audit logs, security scanning, dependency updates, network segmentation and private admin surfaces. Public Pages contains no credentials, private hosts or user data. Confirmed-email backend uses random single-use 15-min link digest, 8-hour session cookie HttpOnly/Secure/SameSite, request rate limit, origin checks, local SQLite. Real provider/MTA, abuse handling, privacy retention/deletion, monitoring, TLS, and access testing remain release gates. Email verification is not MFA. Never expose token-only admin endpoints to visitors. Mail scanner may prefetch links; add explicit human confirmation before production. Review reverse proxy forwarded-address policy, rate limits and shared IP behavior.
FinOps: cost allocation, tagging, budget alert, rightsizing, idle cleanup, retention, cost per successful synthetic transaction measured only after real infrastructure. Free tier and credits are not guarantees; never assume spending cap. Track storage, data transfer, CPU/RAM, public IP, taxes, backups and domain. No paid cloud deployed in this project.
Operational risk: vendor availability, ARM vs x86 image architecture, version support, secret leakage, exposed administration, storage growth, false alerts and single-node failure. Choose staged profiles based on measurements not assumptions.

## 8. SRE Manager operating model
| Cadence | Agenda | Output |
| --- | --- | --- |
| Daily | SLO burn / active SEV / paging noise / capacity | Prioritized actions, owners |
| Weekly | Incident trends, repeat failures, toil, deployment risk | Problem backlog and reliability work |
| Monthly | SLO review with Product, cost/capacity, access/security | Roadmap, cost decisions, risk acceptance |
| Quarterly | DR, game day, platform health, skills coverage | Tested RTO/RPO, updated runbooks/RACI |

RACI: Product accountable for business SLO agreement; SRE responsible for reliability engineering and guardrails; Platform owns runtime and delivery; developers own app defects and instrument code; Security consulted; Service Operations coordinates incident comms, escalation and handover. Management should not treat SRE as generic ticket queue. Allocate time for engineering and automate repetitive manual actions; quantify toil hours saved before claiming savings. People: learning plans, sustainable on-call, fair rotations, postmortems without blame, clear escalation authority, coaching, feedback, measurable outcomes.

Production readiness review: ownership, dependency graph, runbooks, SLO, dashboard, tested alerts, capacity, DR restore, CI/CD/rollback, secure secrets, data retention, cost. Reject readiness when unresolved critical risk remains; use documented acceptance by accountable owner.

## 9. Interview drill — questions and concise answers
1. SRE vs DevOps? DevOps is collaborative delivery culture and practices; SRE makes reliability an engineering problem with SLOs, error budgets, automation and sustainable operations.
2. Why three monitoring tools? Prometheus/Grafana for app SLIs and cloud-native telemetry; Zabbix and Pandora for independent probes and mixed legacy estate. One authoritative page for an incident, avoid alert duplication.
3. How do you manage a SEV1? Establish impact and commander, delegate roles, acknowledge, stabilize, communicate cadence, validate with SLI recovery, review blamelessly.
4. How do you choose SLO? Align user journey, business risk and engineering cost; use objective measurable SLI and rolling window; revisit based on evidence.
5. What would you do with 100% SLO for an ordinary service? Discuss economic cost and realistic risk; target enough reliability, avoid unnecessary complexity.
6. High latency but low CPU? Investigate downstream latency, locks/pools/queues, network, traces, throughput and saturation elsewhere, then test hypotheses.
7. When do you automate remediation? Bounded reversible action and reliable detection, idempotent workflow, safe guards and human approval for risky changes; measure efficacy and rollback.
8. Is your public lab production cloud? Public portfolio is hosted on GitHub Pages; real native test evidence is local. Browser simulation illustrates operations. Container and enterprise integrations are configured for validation, not falsely marked live.
9. How do you demonstrate leadership? Explain stakeholder communication, ownership, readiness gate, on-call sustainability, postmortem actions, cost decisions and coaching from your actual experience. Do not invent numbers.
10. What is your largest remaining engineering risk? Independent public runtime and real provider integrations, especially security, email delivery, hosting constraints, and recovery under host failure. Mitigate with incremental deployment, staging and evidence.

## 10. Practical learning path (study / reproduce)
- Day 1: run tests and native drill; explain all metric boundaries.
- Day 2: inspect instrumentation and PromQL, reproduce local HTTP 201/503 and read trace_id.
- Day 3: inspect incident hub endpoints /incidents, /tickets, /cmdb, /notifications; trace automatic ticket and request transitions.
- Day 4: read Compose and dashboards; deploy in Linux when available; inspect logs and traces; run failure exercise.
- Day 5: practice K3s deployment, service/port-forward, pod deletion, rollout and rollback; explain single node tradeoffs.
- Day 6: configure Zabbix, Pandora, GLPI; establish CMDB relation and incident bridge; capture evidence.
- Day 7: present executive summary and 5-minute technical demo in English; repeat in Portuguese; practice one STAR story from previous work.
- Further study: Google SRE books (https://sre.google/books/), Kubernetes docs (https://kubernetes.io/docs/), Prometheus docs (https://prometheus.io/docs/), Grafana docs (https://grafana.com/docs/), OpenTelemetry docs (https://opentelemetry.io/docs/), ITIL terminology. Read official version-specific documentation when configuring vendors.

## 11. Vocabulary (ES / EN / PT-BR)
| English | Español | Português |
| --- | --- | --- |
| Reliability | Confiabilidad | Confiabilidade |
| Availability | Disponibilidad | Disponibilidade |
| Latency | Latencia | Latência |
| Throughput | Tasa de procesamiento | Vazão |
| Saturation | Saturación | Saturação |
| Error budget | Presupuesto de error | Orçamento de erros |
| Burn rate | Tasa de consumo | Taxa de consumo |
| On-call | Guardia | Plantão |
| Acknowledgement | Reconocimiento | Reconhecimento |
| Escalation | Escalamiento | Escalonamento |
| Service owner | Responsable del servicio | Responsável pelo serviço |
| Toil | Trabajo operativo repetitivo | Trabalho operacional repetitivo |
| Runbook | Guía operativa | Guia operacional |
| Postmortem | Revisión posterior al incidente | Revisão pós-incidente |
| Root cause analysis | Análisis de causa raíz | Análise de causa raiz |
| Blast radius | Alcance del impacto | Raio de impacto |
| Rollback | Reversión | Reversão |
| Change failure rate | Tasa de cambios fallidos | Taxa de falhas de mudança |
| Readiness | Preparación | Prontidão |
| Workload | Carga de trabajo | Carga de trabalho |
| Resilience | Resiliencia | Resiliência |
| Recovery point | Punto de recuperación | Ponto de recuperação |
| Incident commander | Coordinador del incidente | Coordenador do incidente |
| Configuration item | Elemento de configuración | Item de configuração |
| Service request | Solicitud de servicio | Solicitação de serviço |
| Synthetic monitoring | Monitoreo sintético | Monitoramento sintético |
| Observability | Observabilidad | Observabilidade |
| Trace | Traza | Rastreamento |
| Distributed tracing | Trazabilidad distribuida | Rastreamento distribuído |

## 12. What to publish on CV
Independent project: Reliability Lab — SRE & Service Reliability Management. Designed and tested an instrumented synthetic service with automated incident lifecycle, persistent ticketing and a service dependency catalog; published a multilingual portfolio with reproducible test evidence and deployment configurations for cloud-native observability and enterprise ITSM. Do not claim global HA, verified production SLO, active cloud monitoring, real paging, verified email delivery or third-party integrations until evidence exists.

## CI validation log — 30 December 2026 (Montevideo)

- Native automated tests and controlled HTTP 503 drill: passed. [Native job](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52878083647/job/163699780736).
- Linux Docker Compose: all ten core services built/started; Checkout, Incident Hub, Prometheus, Alertmanager and Grafana reported ready. Actual Prometheus → Alertmanager → Incident Hub created, acknowledged and automatically resolved a ticket. Measured MTTD **83.747 s**, MTTA **0.337 s**, MTTR **300.005 s** (detection to resolution, includes rolling alert window). The full CI job failed after the incident lifecycle because Loki returned HTTP 503; Alloy returned ready; Tempo readiness not established. [Compose evidence](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52878083647/job/163699781302). This is a finding, not a green release gate.
- Zabbix 7.0.33 API responded and created an HTTP scenario, but the initial test did not observe a successful sample. After correcting web item polling, the rerun passed and observed HTTP 200. [Verified Zabbix job](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879503304/job/163704473922).
- GLPI returned the expected HTML at startup. Ticket API, CMDB relations and migrations are not verified. [Enterprise run](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52878501348).
- Pandora Open isolated vendor-manifest startup workflow: initial run failed due to a script escaping error; corrected rerun passed isolated startup. [Verified Pandora startup](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879145535). Event integration is not verified.
- Long-lived cloud host, operational mail relay, real page delivery, Kubernetes multi-node HA, Loki log ingestion and Tempo trace query remain release gates. Public static simulation is intentionally not a production backend.

Practice the reporting habit: record observed behavior, expected behavior, impact, investigation and next verification; never relabel partial success as a pass.
## 13. Postmortem del ejercicio controlado (sin culpa)

**Condición:** inyección deliberada de errores HTTP 503 en Checkout, durante una ejecución privada en GitHub Actions; alcance: tráfico sintético, sin datos ni transacciones reales. **Causa inmediata conocida:** modo de fallo intencional. No se extrapola a fallos del negocio.

| Hito | UTC del 31/12/2026 |
| --- | --- |
| Alerta disparada y ticket creado | 01:25:04.008 |
| Reconocimiento automatizado de prueba | 01:25:04.345 |
| Alerta y ticket resueltos | 01:30:04.013 |

Detección 83.747 s; reconocimiento 0.337 s; resolución desde detección 300.005 s. El reconocimiento automático en CI no representa la respuesta de una persona de guardia. La ventana de 5 minutos contribuye al retraso de resolución de la alerta, por lo que estos valores no deben confundirse con la duración exacta de la indisponibilidad de Checkout. Un solo ejercicio tampoco estima tendencias poblacionales de MTTR o MTBF.

**Acciones del SRE Manager:** (1) medir por separado recuperación del servicio y cierre de alerta/ticket; (2) decidir con el equipo si el retraso de detección satisface el riesgo admitido, ajustar reglas y repetir; (3) revisar disponibilidad e ingestión Loki y consultas Tempo, no solo estado del contenedor; (4) comprobar integración de incidentes en GLPI, correlación del CI y notificaciones externas; (5) definir objetivos RTO/RPO y ensayar restauración del estado persistente. Cada acción requiere un propietario, criterio medible de aceptación y fecha de revisión; el cierre del incidente no implica cierre de las acciones de mejora.

**Prueba Kubernetes:** ensayo aprobado en K3s temporal de un nodo con dos réplicas de Checkout. Se verificó HTTP 200 antes y después de eliminar un pod; las dos réplicas volvieron a Ready en 33 s. [Ejecución Kubernetes](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879853404). No es alta disponibilidad ante la pérdida de un nodo.
## Interactive topology and portal access

On the public portfolio, select each node under Architecture. Technology-specific nodes map to the following actual interfaces when the lab is provisioned. The public GitHub Pages site is not the live observability backend. All management interfaces remain private; the infrastructure layer is intentionally inert. Use an authorized SSH tunnel or private VPN, not Internet-exposed management ports. The browser stores no credentials for these links.

| Tool | Private interface |
|---|---|
| Checkout API | http://127.0.0.1:8080/ |
| Grafana | http://127.0.0.1:3000/ |
| Prometheus | http://127.0.0.1:9090/ |
| Alertmanager | http://127.0.0.1:9093/ |
| Loki / Alloy | Grafana Explore, select Loki datasource; collector internal status remains private |
| Tempo | Grafana Explore, select Tempo datasource |
| Zabbix | http://127.0.0.1:8082/ |
| Pandora FMS | http://127.0.0.1:8081/ (separate vendor deployment, use private tunnel) |
| GLPI | http://127.0.0.1:8083/ |
| Incident Hub | http://127.0.0.1:8090/console (read-only UI; enter private OPS_TOKEN from local environment) |

Example private SSH forwarding (only to your authorized lab host): `ssh -N -L 8080:127.0.0.1:8080 -L 3000:127.0.0.1:3000 -L 9090:127.0.0.1:9090 -L 9093:127.0.0.1:9093 -L 8082:127.0.0.1:8082 -L 8083:127.0.0.1:8083 -L 8090:127.0.0.1:8090 lab-user@LAB_HOST`. Pandora uses its own host/tunnel port 8081. Do not share secrets. For eventual public portfolio access, use a dedicated staging tenant with email-verified access, read-only RBAC and sanitized data; do not publish privileged API tokens, administrative routes, internal IPs, or default credentials. Vendor SSO/authorization must be reviewed individually before enabling public user access. Prometheus and Alertmanager cannot be blindly published behind a shared login because they expose operational details and mutation endpoints. Prefer read-only Grafana dashboards for public users.

### Follow-up: full Compose CI gate passed

After adding bounded independent readiness retries, the third Linux Compose validation succeeded (30 December 2026, 22:43 local). Loki, Tempo and Alloy returned ready after the real alert lifecycle; the incident was resolved with detection 83.604 s, automated acknowledgement 0.461 s and resolution 300.004 s. This verifies readiness, not end-to-end log ingestion or trace queries. [Successful Compose job](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879595838/job/163704778655).