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
| K3s | Manifests and deployment plan; not multi-node HA or validated cluster |
| Public authenticated live backend | Not active; requires persistent HTTPS hosting and mail delivery |
| Real SMS, push or phone paging | Not activated |

No employer data, secrets, or real payments. Public browser simulation is illustrative; native local evidence is measured. For deploy instructions see README.md in archive. For SRE leadership and preparation see the guide.

## Run
Node.js 24:
    node --test tests/*.test.mjs
    node scripts/init-env.mjs
    node scripts/local-lab.mjs --drill
For full stack on supported Linux Docker host: review README first, ensure resource capacity, then docker compose config and docker compose up -d --build. Never run unsafe production experiments or expose ops endpoints to the public.
