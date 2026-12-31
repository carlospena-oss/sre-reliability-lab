# Native service operations API
Requires private OPS_TOKEN bearer. Run with node scripts/local-lab.mjs; no public administrative endpoints.
GET /incidents, /incidents/:id, /kpis, /cmdb, /tickets, /tickets/:id, /notifications
POST /incidents/:id/ack {actor}; /resolve {note}; /ticket {ticket}
POST /tickets {title,service,description}; transition with POST /tickets/:id/transition {state,note}.
Request transitions open -> in_progress -> resolved -> closed. Incident tickets are synchronized with incident status automatically. Native notifications are durable simulated primary and fallback events, not real calls or messages.
Configuration items are persisted from seed on first run. The catalog records owner, dependencies and tier; no discovery, full change control or real GLPI synchronization is claimed. For vendor integration follow the main README and test in a private environment.

The private read-only Incident Hub console is available at `http://127.0.0.1:8090/console`. Enter the administrator-provided OPS_TOKEN manually (do not embed it in URLs or public sites). All data is fetched through the existing authenticated GET routes. The browser holds the token only in memory and lock clears it. Public access to this console is not recommended; OPS_TOKEN is a privileged API credential. A public deployment would need a distinct read-only authenticated role.
