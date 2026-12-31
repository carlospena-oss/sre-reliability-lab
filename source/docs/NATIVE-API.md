# Native service operations API
Requires private OPS_TOKEN bearer. Run with node scripts/local-lab.mjs; no public administrative endpoints.
GET /incidents, /incidents/:id, /kpis, /cmdb, /tickets, /tickets/:id, /notifications
POST /incidents/:id/ack {actor}; /resolve {note}; /ticket {ticket}
POST /tickets {title,service,description}; transition with POST /tickets/:id/transition {state,note}.
Request transitions open -> in_progress -> resolved -> closed. Incident tickets are synchronized with incident status automatically. Native notifications are durable simulated primary and fallback events, not real calls or messages.
Configuration items are persisted from seed on first run. The catalog records owner, dependencies and tier; no discovery, full change control or real GLPI synchronization is claimed. For vendor integration follow the main README and test in a private environment.
