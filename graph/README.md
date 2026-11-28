# TraceNet

Disease contact tracing on a people graph.

## About

TraceNet helps a local health office find who met whom, rank the risk, and act early. People are nodes. Contacts are edges. The edges come from three places: reported contacts, people who stayed at the same place at the same time, and household members.

What it does:

- Registry of people, households, places, visits and reported contacts, with sample data for Valenzuela City.
- Case and lab test records. A positive test creates or confirms a case.
- Contact trace from any case. It walks the graph to 1 to 4 degrees, scores each contact as high, medium or low risk, and suggests quarantine dates and a test date. One click creates the quarantine records, tasks and alerts.
- Network explorer with a force layout, zoom and pan, filters, a path finder (strongest route and fewest steps), key connectors, centrality ranks and case clusters.
- Likely source finder for a case, and a transmission tree with superspreaders and the effective reproduction number.
- Hotspot map of places with infectious visitors.
- Outbreak simulation. Random spread runs on the real network, then compares actions such as quarantining traced contacts, closing hotspots or vaccinating key people.
- Daily check ins for people in quarantine, tasks, and alerts for new cases, missed check ins, hotspots and clusters.
- Map data import for any area. An admin uploads OpenStreetMap exports (places, roads, optional barangay boundaries). The site builds a road network from them and can show roads and walking or driving routes between places on the hotspot map.
- CSV reports, user roles and an audit log.

How risk is scored: base transmissibility of the disease, times distance, shared minutes, masks, ventilation and setting, and the vaccine status of the exposed person. A person's infectious window comes from the symptom onset, or the test date when there is no onset.

## Installation

Requirements: Node 22 or newer.

Backend:

```bash
cd backend
npm install
cp .env.example .env
```

Open `.env` and set the seed passwords (`SEED_ADMIN_PASSWORD`, `SEED_TRACER_PASSWORD`, `SEED_VIEWER_PASSWORD`). Then create the database and the sample data:

```bash
npm run seed
```

Use `npm run seed:reset` to wipe and rebuild it.

Frontend:

```bash
cd frontend
npm install
```

## Usage

Start both apps in two terminals:

```bash
cd backend && npm run dev
cd frontend && npm run dev
```

- Backend: http://localhost:4005
- Frontend: http://localhost:6005 (the dev server proxies `/api` to the backend)

Sign in with the seeded accounts (`admin@contact-tracing.local`, `tracer@contact-tracing.local`, `viewer@contact-tracing.local`) and the passwords you set in `.env`.

Other devices on the same network: set `CORS_ALLOW_LAN=true` in `backend/.env`, then open the site by the host IP on port 6005.

Roles:

- Admin: everything, including users, diseases, deleting people and places, and the audit log.
- Tracer: add and edit records, run and apply traces, manage follow up.
- Viewer: read only. New sign ups start as viewers.

Pages:

- Dashboard: cases by day, reproduction number, hotspots, tasks and alerts.
- Registry: people, households, places, visits, contacts. Person and place pages have full detail.
- Cases: case list, lab tests and CSV reports.
- Tracing: trace, network, hotspots, source and simulation.
- Follow Up: quarantine with check ins, tasks, alerts.
- Admin: users, diseases, audit log.

Map data: sign in as admin, open Admin, Map Data, and upload the OSM exports. The Overpass queries are in `backend/osm_data/README.md`. You can import several areas and switch the active one from the top bar. The active area sets the map center, the barangay list and the roads used for routes. Without an import, the sample Valenzuela view is used.

Use the disease picker in the top bar to switch between COVID-19, Influenza A and Measles. Each has its own incubation, infectious days and transmissibility.

Note: the sample people, places and cases are made up. Place coordinates are approximate.

## Shared Resources

- `Row` and `ResponsiveLabel` (`components/ui/row.tsx`): every horizontal group uses `Row` with an explicit `justify`; labels switch between long and short text on small screens.
- `Popover` (`components/ui/popover.tsx`): portal based panel, bottom sheet on small screens, Escape closes only the popover.
- `DateField`, `TimeField`, `DateTimeField` (`components/ui/date_fields.tsx`): custom pickers, no native date or time inputs. Values are stored as `YYYY-MM-DD`, `HH:MM` and `YYYY-MM-DDTHH:mm`.
- `Modal`, `Button`, `IconButton`, `Icon`, `TextField`, `SelectField`, pagination and empty states live in `components/ui`.

## Credits

Author: ryzkeos

Published: November 2026

Built with React, TypeScript, Vite, Leaflet, Node, Express, SQLite and zod.

## Version History

- v0.3: custom date, time and select controls, and one row layout component.
- v0.2: map data import, road network and routes.
- v0.1: first version with registry, case records, contact tracing, network analysis, source finder, simulation, follow up and admin tools.
