# Hybrid deployment — zero additional hosting cost

## Local native track (Windows or Linux, Node 24)

This mode requires no Docker, WSL, cloud credentials or Internet downloads. It binds to loopback, uses a native synthetic probe (not Prometheus) and the persistent Incident Hub. All demo data are synthetic.

```powershell
node --test tests/lab.test.mjs
node scripts/local-lab.mjs --drill
```

The drill starts both services, triggers a controlled failure, waits for the probe to create an incident, acknowledges it, restores the service and records the verified incident timeline. It shuts down the lab after exporting `portfolio/evidence/native-drill.json`. Generated tokens and data remain private in `.env` and `data/`.

For an interactive lab: `node scripts/local-lab.mjs` then use `http://127.0.0.1:8080` and the private Incident Hub on port 8090. Stop with Ctrl+C. Use `node scripts/hybrid-drill.mjs` only when both services are running and reachable in the same host/network environment. Never publish `data/`, `.env`, secrets, admin/metrics/incident endpoints, private logs or databases.

## Public portfolio

`portfolio/` is an independent static site. It publishes only sanitized architecture and explicitly scoped evidence. On GitHub, create a new repository with your approval, review the file list before making the repository public, configure Pages source to GitHub Actions, then manually run the **Publish portfolio** workflow. Review the generated URL and verify on a mobile and desktop viewport. The workflow is manual to prevent accidental publication. GitHub authentication and repository creation remain prerequisites.

## Full local stack (pending Docker/Kubernetes host)

The project still requires a Linux Docker engine (or Docker Desktop/WSL2), or access to a Linux VM/cluster. Do not install or modify your existing AI environment without confirming its topology and resource budget. After choosing the host, use the original Compose profiles and Kubernetes track documented in the README. On a small host bring up core observability, then Zabbix/GLPI, then Pandora on x86 where necessary. No tool is implied to have been deployed merely by the native probe test.

For a public demonstration, keep the static portfolio continuously accessible, and publish only a separately hardened demo reverse-proxy endpoint when needed. A temporary Cloudflare Quick Tunnel is not a permanent production URL. The direct local checkout server is **not** ready for public exposure because it contains admin and metrics paths; require an explicit operator approval, tunnel only a hardened allowlisted proxy, and add access controls/rate limits before publishing. Never publish admin, metrics, incident hub, Grafana or CMDB interfaces directly.
