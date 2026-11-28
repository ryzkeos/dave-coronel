# OSM Data

Keep your OpenStreetMap export files for your area in this folder, then upload them in the site: Admin, Map Data, Import an Area. The site reads the files from your browser, so the folder is only a place to keep them. The `.json` files here are not committed to git.

## Files

- `places.json`: schools, hospitals, clinics, markets, malls, churches, parks, factories, offices, terminals, barangay halls, city hall
- `roads.json`: highways in the area (skip footways if the file is too big)
- `boundaries.json` (optional): barangay boundaries (admin_level 10)

## How to export

1. Open https://overpass-turbo.eu
2. Set the map to your area, paste a query, press Run.
3. Press Export, then "raw OSM data" (JSON), and save it here with the file name above.

Example query for places (change the area name):

```
[out:json][timeout:90];
area["name"="Valenzuela"]["admin_level"="5"]->.a;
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
area["name"="Valenzuela"]["admin_level"="5"]->.a;
way(area.a)["highway"~"motorway|trunk|primary|secondary|tertiary|residential|unclassified|service"];
out geom;
```
