# Reliability Lab — frontend v2

This is an independent frontend evolution of the stable `../portfolio` directory. A preparation script copies its public-only content, translations, simulation and evidence. No Kubernetes deployments or backend services are changed.

## Run locally

From this directory:

    npm.cmd ci
    npm.cmd run build
    npm.cmd run preview -- --port 4173

Open http://127.0.0.1:4173/?lang=es. For iterative development use npm.cmd run dev.

## Implemented

React / TypeScript / Vite, Tailwind utilities, Radix tabs and slot, React Flow dependency graph, TanStack Table v8 catalog, ECharts measured native drill, Motion, Lucide, Simple Icons, Sonner notifications, i18next for the new views. The old locale catalog remains active for existing sections. The shadcn CLI is installed; the current reusable button follows the Radix/cva composition pattern; additional registry components have not been generated. axe-core is installed for a future dedicated accessibility audit.

The existing service portal addresses are private and rely on configured tunnels. The graph is a target topology and evidence statuses are not real-time health.

## Verification

    npm.cmd run check
    npm.cmd run build
    npm.cmd test

The smoke test validates the graph, catalog, portal links, language switching, fault/ack/recovery simulation, theme, chart, mobile overflow and browser errors. Chrome is used from the standard Windows installation or CHROME_PATH.

Build limitations: Vite reports classic legacy asset and bundle-size warnings; legacy assets are copied to dist and tested via HTTP. Further code splitting and accessibility review are recommended before public publication. The stable portfolio is retained; no GitHub deployment has been performed.

## UX audit

Run `npm.cmd run build`, then `npm.cmd run audit`. The test runs axe WCAG 2 A/AA + 2.1 AA rule tags on three states: desktop dark map (ES), desktop light catalog (ES), and mobile light map (PT). All three reported zero automated violations and the interaction smoke test passed. This is not WCAG conformance certification; manual keyboard and assistive technology tests remain required. Results are written in ../data/portfolio-v2-accessibility.json.

ECharts is now lazy-loaded when near the evidence section; initial entry bundle reduced from ~1.24 MB to ~779 KB minified (~255 KB gzip). The build still has a chunk-size warning; further splitting is possible.

The shadcn CLI dry-run could not reach ui.shadcn.com (proxy connection refused). Existing Radix/CVA buttons remain in use.
