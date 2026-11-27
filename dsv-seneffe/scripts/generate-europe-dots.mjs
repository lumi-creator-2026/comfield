// Generates a dot-matrix of European land masses (lon/lat) for the 3D map.
// Source geometry: Natural Earth via `world-atlas` (public domain).
// Output: src/data/europe-dots.json — [[lon, lat], ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/land-50m.json'), 'utf8'));
const land = feature(topo, topo.objects.land);

const BOUNDS = { lonMin: -12, lonMax: 34, latMin: 34.5, latMax: 66 };
const STEP = 0.42; // degrees (lat); lon step is corrected for latitude below
const dots = [];
for (let lat = BOUNDS.latMin; lat <= BOUNDS.latMax; lat += STEP) {
  const lonStep = STEP / Math.cos((lat * Math.PI) / 180);
  for (let lon = BOUNDS.lonMin; lon <= BOUNDS.lonMax; lon += lonStep) {
    if (geoContains(land, [lon, lat])) dots.push([+lon.toFixed(2), +lat.toFixed(2)]);
  }
}
writeFileSync(new URL('../src/data/europe-dots.json', import.meta.url), JSON.stringify(dots));
console.log(`europe-dots.json: ${dots.length} dots`);
