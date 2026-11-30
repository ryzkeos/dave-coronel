# OSM Data

Keep your OpenStreetMap export files for your area in this folder. The `.json` files here are not committed to git.

## Files

- `places.json`: schools, hospitals, clinics, markets, malls, churches, parks, factories, offices, terminals, barangay halls, city hall (required for `npm run seed:info`)
- `roads.json`: highways in the area (skip footways if the file is too big)
- `boundaries.json` (optional): barangay boundaries (admin_level 10)

`npm run seed:info` imports these files and then builds the mockup people, visits, contacts and cases around the real places in them. The area name comes from `OSM_AREA_NAME` in the env file. You can also upload the same files in the site: Admin, Map Data, Import an Area.

## How to export

1. Open https://overpass-turbo.eu
2. Set the map to your area, paste a query, press Run.
3. Press Export, then "raw OSM data" (JSON), and save it here with the file name above.

Example query for places (change the area name):

```
[out:json][timeout:90];
area["name"~"Valenzuela"]["boundary"="administrative"]["admin_level"="6"]->.a;
(
  nwr(area.a)["amenity"~"school|university|hospital|clinic|marketplace|place_of_worship|bus_station"];
  nwr(area.a)["shop"="mall"];
  nwr(area.a)["leisure"="park"];
  nwr(area.a)["industrial"];
  nwr(area.a)["office"];
);
out center;
```

Example query for roads:

```
[out:json][timeout:120];
area["name"~"Valenzuela"]["boundary"="administrative"]["admin_level"="6"]->.a;
way(area.a)["highway"~"motorway|trunk|primary|secondary|tertiary|residential|unclassified|service"];
out geom;
```

Example query for barangay boundaries (optional):

```
[out:json][timeout:90];
area["name"~"Valenzuela"]["boundary"="administrative"]["admin_level"="6"]->.a;
rel(area.a)["boundary"="administrative"]["admin_level"="10"];
out geom;
```
