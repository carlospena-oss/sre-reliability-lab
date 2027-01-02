# Reliability Lab v1.0 — Release / verification
Public portfolio: https://carlospena-oss.github.io/sre-reliability-lab/
GitHub source archive: Reliability_Lab_SRE_v1.0.zip
Technical and interview guide: PORTFOLIO-GUIDE.md

## Release gate
| Capability | Actual release status |
|---|---|
| Public multilingual portfolio and isolated simulation | Static artifact, published on GitHub Pages after deployment |
| Native Checkout API and incident hub | Local test suite |
| Native ticket creation, service request lifecycle, CI catalog, simulated primary page | Local test suite |
| Local controlled incident detection/recovery | Sanitized timed evidence stored in portfolio/evidence |
| Email-confirmation logic | Local isolated delivery-mock tests; no actual email sent |
| Compose, Grafana, Prometheus, Loki, Tempo, Alertmanager | Configurations supplied; verify workflow and runtime evidence |
| Zabbix, Pandora FMS, GLPI | Vendor integration templates / deployment instructions; runtime validation pending |
| K3s | Ephemeral single-node K3s: Checkout two-replica deployment and pod recovery verified; no multi-node HA |
| Public authenticated live backend | Not active; requires persistent HTTPS hosting and mail delivery |
| Real SMS, push or phone paging | Not activated |

No employer data, secrets, or real payments. Public browser simulation is illustrative; native local evidence is measured. For deploy instructions see README.md in archive. For SRE leadership and preparation see the guide.

## Run
Node.js 24:
    node --test tests/*.test.mjs
    node scripts/init-env.mjs
    node scripts/local-lab.mjs --drill
For full stack on supported Linux Docker host: review README first, ensure resource capacity, then docker compose config and docker compose up -d --build. Never run unsafe production experiments or expose ops endpoints to the public.

## CI validation log — 30 December 2026 (Montevideo)

- Native automated tests and controlled HTTP 503 drill: passed. [Native job](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52878083647/job/163699780736).
- Linux Docker Compose: all ten core services built/started; Checkout, Incident Hub, Prometheus, Alertmanager and Grafana reported ready. Actual Prometheus → Alertmanager → Incident Hub created, acknowledged and automatically resolved a ticket. Measured MTTD **83.747 s**, MTTA **0.337 s**, MTTR **300.005 s** (detection to resolution, includes rolling alert window). The full CI job failed after the incident lifecycle because Loki returned HTTP 503; Alloy returned ready; Tempo readiness not established. [Compose evidence](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52878083647/job/163699781302). This is a finding, not a green release gate.
- Zabbix 7.0.33 API responded and created an HTTP scenario, but the initial test did not observe a successful sample. After correcting web item polling, the rerun passed and observed HTTP 200. [Verified Zabbix job](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879503304/job/163704473922).
- GLPI returned the expected HTML at startup. Ticket API, CMDB relations and migrations are not verified. [Enterprise run](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52878501348).
- Pandora Open isolated vendor-manifest startup workflow: initial run failed due to a script escaping error; corrected rerun passed isolated startup. [Verified Pandora startup](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879145535). Event integration is not verified.
- Long-lived cloud host, operational mail relay, real page delivery, Kubernetes multi-node HA, Loki log ingestion and Tempo trace query remain release gates. Public static simulation is intentionally not a production backend.

Practice the reporting habit: record observed behavior, expected behavior, impact, investigation and next verification; never relabel partial success as a pass.

Kubernetes recovery exercise: passed — two replicas, HTTP 200 before/after deletion, 33 seconds to readiness. [CI run](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879853404). Single-node; not multi-node HA.
Interactive topology: https://carlospena-oss.github.io/sre-reliability-lab/?lang=es#architecture . Each component links to its actual **private** portal or the appropriate query interface in Grafana and CI evidence. The public page is static; loopback URLs require a running stack or authorized tunnel. Incident Hub read-only console is available on /console; OPS_TOKEN must be provided manually and is held only in page memory. Infrastructure has no portal links.

### Follow-up: full Compose CI gate passed

After adding bounded independent readiness retries, the third Linux Compose validation succeeded (30 December 2026, 22:43 local). Loki, Tempo and Alloy returned ready after the real alert lifecycle; the incident was resolved with detection 83.604 s, automated acknowledgement 0.461 s and resolution 300.004 s. This verifies readiness, not end-to-end log ingestion or trace queries. [Successful Compose job](https://github.com/carlospena-oss/sre-reliability-lab/actions/runs/52879595838/job/163704778655).
### Technology marks
The topology uses publisher-provided logos from [Grafana Labs OSS](https://grafana.com/oss/), [Zabbix brand resources](https://www.zabbix.com/trademark), [Pandora FMS media kit](https://pandorafms.com/es/mediakit/) and [GLPI](https://www.glpi-project.org/en/). Alertmanager uses the Prometheus project mark with its distinct node label. Checkout API and Incident Hub are lab-original components and retain their own monograms. Logos are displayed solely for identification, not endorsement. The site loads these image URLs without a referrer; the component abbreviation remains as a fallback if an image is unavailable.

## Portfolio frontend 2.0

The new frontend contains React Flow dependencies, a searchable service catalog, lazy-loaded drill visualizations, ES/PT-BR/EN, light/dark mode, and responsive navigation. The prior single-file portfolio is retained at [v1/index.html](v1/index.html). Source: [source/portfolio-v2](source/portfolio-v2/README.md). The new UI retains the same evidence boundaries; it does not activate a public backend, live health signals, or third-party integrations.

Local validation: TypeScript, Vite production build, Playwright interaction tests, and automated axe audits of three interface states. No automated violations were reported; manual accessibility and production hosting validation remain pending.
