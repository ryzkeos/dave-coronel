# TraceNet

Disease contact tracing on a people graph.

## About

TraceNet helps a local health office find who met whom, rank the risk, and act early. People are nodes. Contacts are edges. The edges come from three places: reported contacts, people who stayed at the same place at the same time, and household members.

What it does:

- Registry of people, households, places, visits and reported contacts, with sample data built around your own OpenStreetMap files.
- Case and lab test records. A positive test creates or confirms a case.
- Contact trace from any case. It walks the graph to 1 to 4 degrees, scores each contact as high, medium or low risk, and suggests quarantine dates and a test date. One click creates the quarantine records, tasks and alerts.
- Network explorer with a force layout, zoom and pan, filters, a path finder (strongest route and fewest steps), key connectors, centrality ranks and case clusters.
- Likely source finder for a case, and a transmission tree with superspreaders and the effective reproduction number.
- Map of hotspots, suspected contacts and likely sources, tied to each case by links.
- Outbreak simulation. Random spread runs on the real network, then compares actions such as quarantining traced contacts, closing hotspots or vaccinating key people.
- Daily check ins for people in quarantine, tasks, and alerts for new cases, missed check ins, hotspots and clusters.
- CSV reports, user roles and an audit log.
- Map data import, a road layer from OpenStreetMap and an area picker.
- Road routes between any two places or taps on the map, with up to three options and the hotspots each one passes.
- Custom date, time and select pickers instead of the browser ones, and one shared row layout so button groups and cards line up on every screen size.

How risk is scored: base transmissibility of the disease, times distance, shared minutes, masks, ventilation and setting, and the vaccine status of the exposed person. A person's infectious window comes from the symptom onset, or the test date when there is no onset.

The backend runs on port 4014 and the frontend on 6014. The frontend proxies the api to the backend, and the backend accepts private network origins, so another device on the same network opens the app at the computer address.

## Credits

- Author: ryzkeos
- Published: November 28, 2026
- Built with: React, TypeScript, Vite, Leaflet, Node.js, Express, SQLite, Zod

## Version history

### v0.1 (2026-11-27)

- Added the registry, the case records, the contact tracing, the network analysis, the source finder, the simulation, the follow up and the admin tools.

### v0.2 (2026-11-28)

- Added the OpenStreetMap import, the road network and the route api.
- Added the map data page, the area picker, the road layer and the route tool.
- Added the map data folder with the export steps.

### v0.3 (2026-11-28)

- Replaced the browser date, time and select controls with custom pickers.
- Added the shared row layout for button groups, tabs, stat cards and tags.

### v0.4 (2026-11-29)

- Added suspects on the map: exposed contacts and likely sources, linked to their case, with a case filter.
- Added route options from places, people or taps on the map, and the hotspots each route passes.
- Merged the hotspot page into the map page.
- Made the network page simpler, with fewer filters and a watch list.
- Made the stat cards smaller and kept them in one row that scrolls on small screens.
- Made button rows fill their row, kept the nav icons small beside the label, and lined up the report download buttons.

### v0.4.1 (2026-11-29)

- Made filter buttons, nav buttons and section tabs icon only on small screens.
- Split the map buttons into two rows, layers and filters.

### v0.4.2 (2026-11-29)

- Split the seed into three scripts: `seed` for the admin account, `seed:info` for the mockup data and `seed:reset` to wipe everything.
- Replaced the logout button with an account menu that has Home, Profile and Logout, and added a profile page.

### v0.5 (2026-11-29)

- Added a live location button on the map. It only starts when you tap it, stays in your browser and is never saved.
- Added a Map button for every person on the network page.
- Added the road distance from each suspect to their case, and used it to order the suspects.

### v0.5.1 (2026-11-30)

- You can now add, change or remove your photo on the profile page, and edit your name, email, phone and password there.
- On small screens only the filter buttons turn into icons. The bottom bar keeps a small label under each icon and the tabs keep their text.
- The account menu now shows one button per row.

### v0.6 (2026-11-30)

- `npm run seed:info` now reads your OSM files from `backend/osm/` and builds the mockup people, visits, contacts and cases around the real places in them. The built in Valenzuela places and barangays are gone.
- Added the Overpass queries for places, roads and barangay boundaries to `backend/osm/README.md`.
- The profile photo card now shows your full details, and the information and password cards always have the same height.
- New login page with an animated contact graph that traces a case outward from the index case.
