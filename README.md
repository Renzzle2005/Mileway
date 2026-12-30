# Mileway
Mileway is a browser-based navigation app built with JavaScript, HTML, and CSS, featuring interactive maps, route planning, location detection, and on-demand gas station searches along your route. Designed for future integration into custom automotive infotainment systems.

## Run locally

Run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and open
[localhost](http://127.0.0.1:8000). The map style and preview load over HTTP.
Opening index.html directly from disk will not work reliably.

## GitHub Pages

Commit the files in this directory and push to main. In the repository’s
Settings → Pages, choose **Deploy from a branch**, **main**, and **/ (root)**.
Use the HTTPS address GitHub provides so the browser can request location.
There is no build step. Keep the vendor directory and license files intact.

## How the app works

- `index.html` defines the two modes and shared controls. `style.css` handles
  desktop and mobile layout. Change the default accent in both CSS and app.js.
- `app.js` handles map rendering, GPS, requests, stop selection and local themes.
  The bundled OSRM example in `sample.json` lets the route appear before a search.
- MapLibre GL JS renders a modified OpenFreeMap dark style in `dark.json`.
  Street and place data come from OpenStreetMap contributors.
- Photon receives partial addresses after a typing pause. Select a match to set the route coordinates. Verify the map
  before following directions. OSRM receives route coordinates. Overpass
  receives search areas and interests. Map tiles reveal the visible area.
  Theme images stay in memory. The selected accent and units use local storage.
- Fuel search considers stations near the next 40 km, excludes those whose
  closest route vertex is behind the driver, then compares driving distances
  for up to ten candidates. Divided highways and turnarounds can affect results.
- Trips over 250 km search six areas along the drive. Shorter trips search
  a corridor. Results depend on map tags. Confirm fees and hours with the venue.

## Prototype limits

The public servers have limited capacity. For production use, arrange hosted
or self-hosted routing, geocoding and POI services. This prototype has no
traffic feed, offline maps, lane guidance or automatic rerouting. GPS guidance
needs a secure context and permission. Test while parked or with a passenger.
