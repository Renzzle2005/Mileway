// Centralize element lookup and inline icon paths so controls need no remote icon font.
const $ = (id) => document.getElementById(id),
  icons = {
    nav: "M3 11 21 3l-8 18-2-8Z",
    road: "M8 3 3 21M16 3l5 18M12 4v3m0 4v3m0 4v3",
    gear: "M10 2h4l1 3 2 1 3-.4 2 3.6-2 2v2l2 2-2 3.5-3-.6-2 1-1 3h-4l-1-3-2-1-3 .6-2-3.5 2-2v-2l-2-2L4 5.6 7 6l2-1Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
    pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    swap: "M8 20V4L4 8m12-4v16l4-4",
    arrow: "M5 12h14m-6-6 6 6-6 6",
    target:
      "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v4m0 14v4M1 12h4m14 0h4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    fit: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
    fuel: "M2 21h13M4 21V4q0-2 2-2h5q2 0 2 2v17M4 10h9m0 3h2q2 0 2 2v2a2 2 0 1 0 4 0V8l-4-4m1 2v4h3",
    flag: "M5 21V3q4-2 8 0t7 0v11q-4 2-7 0t-8 0",
  };
// Render only the fixed paths above. The navigation arrow uses a solid fill for visibility.
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="' +
  (k === "nav" ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  icons[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-i]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.i)));
// Use one local time format for the header and arrival estimate.
const clock = (d) =>
    d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  tick = () => ($("clock").textContent = clock(new Date()));
tick();
setInterval(tick, 15000);
const out = document.querySelector("output"),
  results = $("results"),
  from = $("from"),
  to = $("to"),
  go = $("go");
let timer;
/** Replace the previous status timer so an old message cannot hide a newer error. */
function tell(msg, ms = 5500) {
  clearTimeout(timer);
  out.hidden = !msg;
  out.textContent = msg;
  if (ms) timer = setTimeout(() => (out.hidden = true), ms);
}
// Use a local style so the street colors stay consistent across devices.
const map = new maplibregl.Map({
  container: "map",
  style: "dark.json",
  center: [-122.42, 37.78],
  zoom: 13,
  attributionControl: false,
});
map.addControl(new maplibregl.AttributionControl({ compact: true }));
map.on(
  "rotate",
  () =>
    (document.querySelector("#north span").style.transform =
      "rotate(" + -map.getBearing() + "deg)"),
);
$("north").onclick = () => map.resetNorth();
$("plus").onclick = () => map.zoomIn();
$("minus").onclick = () => map.zoomOut();
// Each edit increments revision. A slow response for a previous destination must never replace the current route.
let route,
  markers = [],
  road = false,
  watch = null,
  revision = 0,
  via = [],
  metric = localStorage.unit === "km",
  accent = localStorage.accent || "#a4ff45",
  live,
  idx = 0;
// Convert meters only for display so geographic calculations stay in SI units.
const miles = (m) =>
  (m / (metric ? 1000 : 1609.344)).toFixed(m < 16093 ? 1 : 0) +
  (metric ? " km" : " mi");
/** Show the estimated arrival using the device clock and the routing service’s driving time. */
function stats() {
  let t = Math.round(route.duration / 60);
  $("stats").innerHTML = [
    [
      t >= 60 ? Math.floor(t / 60) + "h " + (t % 60) + "m" : t + " min",
      "Drive time",
    ],
    [miles(route.distance), "Distance"],
    [
      clock(new Date(Date.now() + t * 60000)).replace(
        " ",
        '<span style="font-size:13px"> ',
      ) + "</span>",
      "Arrival",
    ],
  ]
    .map(([v, k]) => "<div>" + v + "<sub>" + k + "</sub></div>")
    .join("");
}
/** Reserve the visible panel footprint so neither endpoint is hidden behind the controls. */
function fit() {
  if (!route) return;
  let mobile = innerWidth <= 760,
    box = document.querySelector("section").getBoundingClientRect(),
    pad = Math.min(90, innerWidth * 0.09, innerHeight * 0.11);
  map.fitBounds(
    route.geometry.coordinates.reduce(
      (b, p) => b.extend(p),
      new maplibregl.LngLatBounds(),
    ),
    {
      padding: {
        left: mobile ? 40 : box.right + pad,
        top: mobile ? 40 : pad,
        right: mobile ? 75 : pad + 70,
        bottom: mobile
          ? Math.min(map.getContainer().clientHeight * 0.56, box.height + 55)
          : pad,
      },
      duration: 0,
      maxZoom: 16,
    },
  );
}
$("fit").onclick = fit;
/** Reclaim map space during guidance and restore the same form on expansion. */
function fold(v) {
  document.body.classList.toggle("fold", v);
  $("fold").textContent = v ? "+" : "−";
  fit();
}
$("fold").onclick = () => fold(!document.body.classList.contains("fold"));
/** Use DOM markers so route endpoints and numbered stops inherit the active theme. */
function marker(p, k) {
  let el = document.createElement("div");
  el.className = "marker " + (k === "flag" ? "end" : "");
  el.innerHTML =
    k === "flag" ? "<i>" + icon(k) + "</i>" : icons[k] ? icon(k) : k;
  let m = new maplibregl.Marker({
    element: el,
    anchor: k === "flag" ? "bottom" : "center",
  })
    .setLngLat(p)
    .addTo(map);
  markers.push(m);
  return m;
}
/** Replace all geometry and pins together to avoid showing stale stops after a route edit. */
function draw(r) {
  route = r;
  idx = 0;
  markers.forEach((m) => m.remove());
  markers = [];
  map
    .getSource("path")
    ?.setData(r ? r.geometry : { type: "FeatureCollection", features: [] });
  if (!r) {
    $("stats").replaceChildren();
    return;
  }
  let pts = r.geometry.coordinates;
  live = marker(pts[0], "nav");
  marker(pts.at(-1), "flag");
  via.forEach((v, i) => marker(v.p, i + 1));
  fit();
  stats();
}
/** Keep the main action in sync with the current mode and GPS session. */
function updateAction() {
  go.innerHTML =
    watch !== null
      ? "End navigation"
      : route
        ? road
          ? "Explore stops " + icon("arrow")
          : icon("nav") + " Start navigation"
        : road
          ? "Plan road trip " + icon("arrow")
          : "Get directions " + icon("arrow");
}
/** Cancel tracking and invalidate asynchronous work without dropping selected stops. */
function reset() {
  closeSuggestions();
  locationRequest++;
  cancelPick();
  revision++;
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  document.body.classList.remove("tracking");
  watch = null;
  go.disabled = false;
  results.replaceChildren();
  tell("");
  draw(null);
  updateAction();
  $("mode").textContent = road ? "ROAD TRIP" : "QUICK NAV";
}
/** Clear intermediate stops when endpoints change because their order may no longer apply. */
function change() {
  via = [];
  $("stops").replaceChildren();
  reset();
  // Destination edits must leave the selected starting pin visible.
  if (from.point && ["My location", "Dropped pin"].includes(from.value))
    marker(from.point, "nav");
}
// Install a glow, outline and center line over the streets once the style is ready.
map.on("load", () => {
  map.addSource("path", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  for (let [id, color, width, blur] of [
    ["glow", accent, 18, 14],
    ["outline", "#101713", 11, 0],
    ["line", accent, 7, 0],
  ])
    map.addLayer({
      id,
      type: "line",
      source: "path",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-width": width, "line-color": color, "line-blur": blur },
    });
  if (route) map.getSource("path").setData(route.geometry);
});
// Load the example independently of tile latency. Never overwrite a user edit.
async function previewRoute() {
  let sample = await (await fetch("sample.json")).json();
  if (!revision) {
    draw(sample.routes[0]);
    updateAction();
  }
}
previewRoute().catch(() =>
  tell("Preview unavailable. Enter a route to begin."),
);
from.point = [-122.426, 37.77];
to.point = [-122.393, 37.795];
// Both inputs share a results list. Only the most recent query may update it.
const suggestions = $("suggestions");
let searchTimer,
  pendingSearch,
  searchField,
  activeOption = -1;

/** Stop stale requests so a slower partial query cannot replace newer results. */
function closeSuggestions() {
  clearTimeout(searchTimer);
  pendingSearch?.abort();
  searchField?.setAttribute("aria-expanded", "false");
  searchField?.removeAttribute("aria-activedescendant");
  searchField = null;
  activeOption = -1;
  suggestions.hidden = true;
  suggestions.replaceChildren();
  $("searchStatus").textContent = "";
}

/** Keep enough context to distinguish streets with the same name in different cities. */
function addressLabel(place) {
  const street = [place.housenumber, place.street].filter(Boolean).join(" ");
  return [
    ...new Set(
      [
        place.name,
        street,
        place.district,
        place.city,
        place.county,
        place.state,
        place.postcode,
        place.country,
      ].filter(Boolean),
    ),
  ].join(", ");
}

/** Store the actual selected geometry. Searching the display label again can return a different place. */
function selectAddress(field, label, point) {
  field.value = label;
  field.point = point;
  closeSuggestions();
  field.blur();
  change();
  if (field === from && !to.point) to.focus();
}

/** Search after a short typing pause. Prefer nearby results only when a real starting point is available. */
async function loadSuggestions(field, query) {
  const request = new AbortController();
  pendingSearch = request;
  const params = new URLSearchParams({ q: query, limit: 8, lang: "en" });
  if (
    field === to &&
    from.point &&
    from.value !== "Market Street, San Francisco"
  ) {
    params.set("lon", from.point[0]);
    params.set("lat", from.point[1]);
  }
  const status = $("searchStatus");
  status.textContent = "Searching places…";
  try {
    const response = await fetch("https://photon.komoot.io/api/?" + params, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(9000)]),
    });
    if (!response.ok) throw Error("Search unavailable");
    const data = await response.json();
    if (request.signal.aborted) return;
    const names = new Set();
    for (const place of data.features) {
      const label = addressLabel(place.properties);
      if (!label || names.has(label)) continue;
      names.add(label);
      const option = document.createElement("div");
      option.id = "address-" + names.size;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.textContent = label;
      option.onclick = () =>
        selectAddress(field, label, place.geometry.coordinates);
      suggestions.append(option);
      if (names.size === 5) break;
    }
    suggestions.hidden = !names.size;
    field.setAttribute("aria-expanded", String(names.size > 0));
    status.textContent = names.size
      ? "Choose a match"
      : "No matches. Try adding a city or ZIP code.";
  } catch {
    if (!request.signal.aborted)
      status.textContent = "Address search unavailable. Press Enter to retry.";
  }
}

/** Skip one-letter searches and avoid sending a request for every keystroke. */
function suggest(field, delay = 330) {
  closeSuggestions();
  if (field.point) return;
  searchField = field;
  const query = field.value.trim();
  if (query.length < 2) {
    if (query) $("searchStatus").textContent = "Type at least two characters.";
    return;
  }
  searchTimer = setTimeout(() => loadSuggestions(field, query), delay);
}

/** Keep keyboard focus in the input while arrow keys move the highlighted choice. */
function addressKeys(event) {
  if (event.isComposing) return;
  const options = suggestions.children;
  if (event.key === "Escape") return closeSuggestions();
  if (event.key === "Enter" && !event.target.point) {
    event.preventDefault();
    if (options.length) options[Math.max(0, activeOption)].click();
    else suggest(event.target, 0);
    return;
  }
  if (!options.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
  event.preventDefault();
  options[activeOption]?.setAttribute("aria-selected", "false");
  const down = event.key === "ArrowDown";
  activeOption =
    activeOption < 0
      ? down
        ? 0
        : options.length - 1
      : (activeOption + (down ? 1 : -1) + options.length) % options.length;
  const option = options[activeOption];
  option.setAttribute("aria-selected", "true");
  event.target.setAttribute("aria-activedescendant", option.id);
  option.scrollIntoView({ block: "nearest" });
}

for (const field of [from, to]) {
  field.autocomplete = "off";
  field.setAttribute("role", "combobox");
  field.setAttribute("aria-autocomplete", "list");
  field.setAttribute("aria-controls", "suggestions");
  field.setAttribute("aria-expanded", "false");
  field.onkeydown = addressKeys;
  field.onfocus = () => suggest(field);
  // Editing invalidates the previously selected coordinates immediately.
  field.oninput = () => {
    field.point = null;
    change();
    suggest(field);
  };
}
// Keep touch selection working even when tapping a result closes the mobile keyboard.
document.addEventListener("click", (event) => {
  if (
    !go.contains(event.target) &&
    event.target !== searchField &&
    !suggestions.contains(event.target)
  )
    closeSuggestions();
});
document.addEventListener("focusin", (event) => {
  if (event.target !== searchField && event.target !== go) closeSuggestions();
});
$("clear").onclick = () => {
  to.value = "";
  to.oninput();
  to.focus();
};
// Swap cached coordinates with their labels to avoid resolving the wrong address.
$("swap").onclick = () => {
  [from.value, to.value] = [to.value, from.value];
  [from.point, to.point] = [to.point, from.point];
  change();
};
/** Share endpoints across modes but keep sightseeing requests out of everyday navigation. */
function screen(v) {
  if (v === road) return;
  road = v;
  $("quick").classList.toggle("on", !v);
  $("trip").classList.toggle("on", v);
  $("prefs").hidden = !v;
  change();
  fold(false);
}
$("quick").onclick = () => screen(false);
$("trip").onclick = () => screen(true);
// A late permission response must not replace a newer address or map pin.
let locationRequest = 0;
let pickingStart = false;

/** Explain the actual failure and offer a precise manual alternative without sending data to an IP lookup service. */
function locationError(code) {
  const messages = {
    blocked:
      "Open Mileway over HTTPS or localhost in a browser that supports location.",
    1: "Location blocked. Allow Location in this site's browser settings and enable Location Services for the browser in your device settings.",
    2: "Your device couldn't find a position. Check Location Services and Wi-Fi or GPS.",
    3: "Location timed out. Check the browser permission prompt and try again.",
  };
  tell(messages[code] || messages[2], 0);
  add(out, "button", "Retry", locate);
  add(out, "button", "Pick start on map", () => {
    pickingStart = true;
    fold(true);
    map.getCanvas().style.cursor = "crosshair";
    tell("Tap the map to set your starting point.", 0);
    add(out, "button", "Cancel", () => {
      cancelPick();
      fold(false);
      tell("");
    });
  });
}

/** Exit pin placement before restoring regular drag and zoom controls. */
function cancelPick() {
  pickingStart = false;
  map.getCanvas().style.cursor = "";
}

/** Keep the pin above the mobile sheet and avoid a long flight from the preview city. */
function setStart(point, label, accuracy) {
  const preview = $("mode").textContent === "ROUTE PREVIEW";
  change();
  from.point = point;
  from.value = label;
  if (preview) {
    to.value = "";
    to.point = null;
  }
  fold(false);
  const mobile = innerWidth <= 760;
  const panel = document.querySelector("section").getBoundingClientRect();
  map.jumpTo({ center: point, zoom: accuracy > 1000 ? 11 : 15 });
  map.panBy(mobile ? [0, panel.height / 2 + 14] : [-panel.right / 2, 0], {
    duration: 0,
  });
  marker(point, "nav");
  tell(
    accuracy == null
      ? "Starting pin set"
      : "Location found · Accuracy ±" + Math.round(accuracy) + " m",
  );
}

// Picking a point is explicit so routine map interaction never changes the start.
map.on("click", (event) => {
  if (pickingStart) setStart(event.lngLat.toArray(), "Dropped pin");
});

/** Try a fresh fix, then allow network positioning or a recent fix on devices without GPS. */
function locate() {
  if (watch !== null) {
    map.easeTo({ center: live.getLngLat(), zoom: 16 });
    return;
  }
  cancelPick();
  if (!window.isSecureContext || !navigator.geolocation)
    return locationError("blocked");
  const request = ++locationRequest;
  tell("Finding your location… Allow access if prompted.", 0);

  /** Bound permission waits too. A browser may leave its own timer paused until the user answers. */
  function attempt(precise) {
    let finished = false;
    const deadline = setTimeout(() => fail({ code: 3 }), precise ? 9500 : 7500);
    /** Only retry temporary failures. A denial needs a browser settings change. */
    function fail(error) {
      if (finished || request !== locationRequest) return;
      finished = true;
      clearTimeout(deadline);
      if (precise && error.code !== 1) {
        tell("Trying network location…", 0);
        attempt(false);
      } else locationError(error.code);
    }
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (finished || request !== locationRequest) return;
          finished = true;
          clearTimeout(deadline);
          setStart(
            [coords.longitude, coords.latitude],
            "My location",
            coords.accuracy,
          );
        },
        fail,
        {
          enableHighAccuracy: precise,
          timeout: precise ? 8000 : 6000,
          maximumAge: precise ? 0 : 60000,
        },
      );
    } catch {
      fail({ code: 1 });
    }
  }
  attempt(true);
}
$("gps").onclick = $("locate").onclick = locate;
/** Bound each network wait and convert HTTP failures into a user-facing retry message. */
async function json(url, timeout = 15000) {
  let res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw Error("Service unavailable. Please retry shortly.");
  return res.json();
}
const osrm = "https://router.project-osrm.org/";
/** Build an ordered driving request. Commit new stops only after OSRM confirms the route. */
async function plan(stops = via) {
  // Never route to a guessed address when the user has not picked a match.
  const unresolved = [from, to].find((field) => !field.point);
  if (unresolved) {
    unresolved.focus();
    suggest(unresolved, 0);
    return;
  }
  reset();
  let id = revision;
  go.disabled = true;
  tell("Finding your route…", 0);
  try {
    const [a, b] = [from.point, to.point];
    let data = await json(
      osrm +
        "route/v1/driving/" +
        [a, ...stops.map((v) => v.p), b].join(";") +
        "?overview=full&geometries=geojson&steps=true",
      30000,
    );
    if (id !== revision) return;
    if (!data.routes?.length) throw Error("No driving route found.");
    from.point = a;
    to.point = b;
    via = stops;
    showStops();
    draw(data.routes[0]);
    tell("");
    updateAction();
    if (road) discover(false);
  } catch (e) {
    if (id === revision) tell(e.message);
  } finally {
    if (id === revision || route) go.disabled = false;
  }
}
// Route form submission and the Enter key through the same action.
document.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  if (watch !== null) {
    stop();
    return;
  }
  if (!route) plan();
  else if (road) discover(false);
  else navigate();
};
/** Release the location watcher to save battery and return to the route overview. */
function stop() {
  document.body.classList.remove("tracking");
  navigator.geolocation.clearWatch(watch);
  watch = null;
  tell("");
  updateAction();
  fold(false);
  $("mode").textContent = "ROUTE READY";
}
// MapLibre distanceTo expects two LngLat instances, while GeoJSON stores arrays.
const dist = (a, b) =>
  maplibregl.LngLat.convert(a).distanceTo(maplibregl.LngLat.convert(b));
/** Find the closest route vertex. The start index excludes portions already driven. */
function nearest(p, pts, start = 0) {
  let best = Infinity,
    i = start;
  for (let j = start; j < pts.length; j++) {
    let d = dist(p, pts[j]);
    if (d < best) {
      i = j;
      best = d;
    }
  }
  return [i, best];
}
// GPS may fall between two distant route vertices, especially on highways.
// Project onto each nearby segment in local meters to avoid false off-route alerts.
function matchPosition(p, pts) {
  let scale = 111320 * Math.cos((p[1] * Math.PI) / 180);
  let best = Infinity,
    index = idx;
  for (let i = idx; i < pts.length - 1; i++) {
    let x = (pts[i][0] - p[0]) * scale,
      y = (pts[i][1] - p[1]) * 111320;
    let dx = (pts[i + 1][0] - pts[i][0]) * scale,
      dy = (pts[i + 1][1] - pts[i][1]) * 111320;
    let t = Math.max(
      0,
      Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)),
    );
    let d = Math.hypot(x + t * dx, y + t * dy);
    if (d < best) {
      best = d;
      index = i;
    }
    if (best < 30 && i > index + 15) break;
  }
  return [index, best];
}
/** Track progress on the planned path and display the next maneuver without repeated routing calls. */
function navigate() {
  let pts = route.geometry.coordinates,
    steps = route.legs.flatMap((l) => l.steps),
    last = 0;
  // Full OSRM steps share one endpoint. Count that point only once.
  for (let s of steps) {
    s.index = last;
    last += s.geometry.coordinates.length - 1;
  }
  if (!navigator.geolocation || !window.isSecureContext)
    return locationError("blocked");
  document.body.classList.add("tracking");
  fold(true);
  $("mode").textContent = "NAVIGATING";
  tell("Waiting for GPS…", 0);
  watch = navigator.geolocation.watchPosition(
    ({ coords: c }) => {
      let p = [c.longitude, c.latitude],
        [i, d] = matchPosition(p, pts);
      if (d > 150) {
        stop();
        tell(
          "Outside this route. Use the location button to route from your GPS position.",
        );
        return;
      }
      idx = i;
      live.setLngLat(p);
      map.easeTo({ center: p, zoom: 16, duration: 600 });
      let next = steps.find((s) => s.index > idx);
      if (dist(p, pts.at(-1)) < 25) {
        stop();
        tell("You’ve arrived.");
        return;
      }
      if (!next) return tell("Follow the route to your destination", 0);
      // Sum the road segments instead of measuring across bends in the road.
      let remaining = dist(p, pts[idx + 1]);
      for (let j = idx + 1; j < next.index && j < pts.length - 1; j++)
        remaining += dist(pts[j], pts[j + 1]);
      let m = next.maneuver;
      tell(
        miles(remaining) +
          " · " +
          (m.type === "arrive"
            ? "Destination"
            : m.type + " " + (m.modifier || "") + " · " + next.name),
        0,
      );
    },
    (error) => {
      stop();
      locationError(error.code);
    },
    { enableHighAccuracy: true, timeout: 15000 },
  );
  updateAction();
}
updateAction();
const types = {
  "National parks": '["boundary"="national_park"]',
  Monuments: '["historic"~"monument|memorial|castle|ruins"]',
  "Scenic views": '["tourism"="viewpoint"]',
  Museums: '["tourism"="museum"]',
  Attractions: '["tourism"~"attraction|theme_park|zoo|aquarium"]',
  Nature: '["natural"~"peak|beach|cave_entrance"]',
};
/** Insert service-provided names as plain text so place data cannot inject markup. */
function add(parent, tag, text, click) {
  let el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  if (tag === "button") {
    el.type = "button";
    el.onclick = click;
  }
  return el;
}
Object.keys(types).forEach((name, i) => {
  let b = add($("tags"), "button", name, () => b.classList.toggle("on"));
  if (i < 3) b.className = "on";
});
/** Make each waypoint removable and recalculate the route when it is removed. */
function showStops() {
  $("stops").replaceChildren();
  via.forEach((v, i) =>
    add($("stops"), "button", v.name + " ×", () =>
      plan(via.filter((x) => x !== v)),
    ),
  );
}
/** Limit query length by sampling at distance intervals rather than every road bend. */
function samplePath(gas) {
  let pts = route.geometry.coordinates,
    a = [pts[idx]],
    d = 0,
    step = gas ? 400 : Math.max(1500, route.distance / 85),
    next = step;
  for (let i = idx + 1; i < pts.length; i++) {
    d += dist(pts[i - 1], pts[i]);
    if (d >= next) {
      a.push(pts[i]);
      next = d + step;
    }
    if (gas && d >= 40000) break;
  }
  if (!gas || d < 40000) a.push(pts.at(-1));
  return a;
}
/** Query OpenStreetMap for selected feature types near a point or route corridor. */
async function search(filters, points, radius) {
  let around =
    "(around:" +
    radius +
    "," +
    points.map(([x, y]) => y.toFixed(4) + "," + x.toFixed(4)).join(",") +
    ")";
  // Request centers instead of full boundaries to keep park and building data small.
  let query =
    "[out:json][timeout:20];(" +
    filters.map((f) => "nwr" + f + around + ";").join("") +
    ");out center 250;";
  let data = await json(
    "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query),
    28000,
  );
  if (data.remark && !data.elements.length)
    throw Error("Search timed out. Try fewer interests.");
  return data.elements;
}
/** Filter candidates against the active route and rank fuel by driving distance or sights by trip order. */
async function discover(gas) {
  if (!route) return tell("Get directions first to search along your route.");
  let id = ++revision,
    pts = route.geometry.coordinates,
    start = pts[idx],
    a = samplePath(gas);
  let filters = gas
    ? ['["amenity"="fuel"]']
    : [...document.querySelectorAll("#tags .on")].map(
        (b) => types[b.textContent] + '["name"]',
      );
  let other = $("custom")
    .value.trim()
    .replace(/[^\p{L}\p{N} ,_-]/gu, "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (!gas && other.length)
    filters.push(
      '[~"^(name|tourism|natural|leisure|amenity|waterway)$"~"' +
        other.join("|") +
        '",i]',
    );
  if (!filters.length) return tell("Select an interest or enter a keyword.");
  results.replaceChildren();
  tell(gas ? "Looking for fuel ahead…" : "Looking for stops…", 0);
  try {
    let raw = [];
    if (!gas && route.distance > 250000) {
      // Spread searches across the drive so one city cannot fill the list.
      for (let i = 1; i <= 6; i++) {
        if (id !== revision) return;
        let p = a[Math.round(((a.length - 1) * i) / 7)];
        try {
          raw.push(...(await search(filters, [p], 16000)));
        } catch (e) {
          if (i === 6 && !raw.length) throw e;
        }
      }
    } else raw = await search(filters, a, gas ? 1600 : 4500);
    if (id !== revision) return;
    let seen = new Set(via.map((v) => v.name)),
      list = [];
    for (let item of raw) {
      // Ways and relations have a center, while individual nodes carry coordinates directly.
      let c = item.center || item,
        p = [c.lon, c.lat],
        t = item.tags,
        name = t.name || t.brand || (gas ? "Fuel station" : "");
      if (!name || (!gas && seen.has(name))) continue;
      let [i, offset] = nearest(p, pts, idx);
      if (gas && (i <= idx || offset > 1600 || dist(p, start) < offset))
        continue;
      seen.add(name);
      list.push({ name, p, t, i, d: dist(p, start), offset });
    }
    list.sort((a, b) => (gas ? a.d - b.d : a.i - b.i));
    if (gas && list.length) {
      list = list.slice(0, 10);
      // Use one driving-distance matrix for the ten closest candidates to limit network calls.
      let matrix = await json(
        osrm +
          "table/v1/driving/" +
          [start, ...list.map((v) => v.p)].join(";") +
          "?sources=0&annotations=distance",
      );
      list.forEach((v, i) => (v.d = matrix.distances[0][i + 1]));
      list = list
        .filter((v) => v.d != null)
        .sort((a, b) => a.d - b.d)
        .slice(0, 1);
    }
    if (id !== revision) return;
    tell("");
    fold(false);
    add(results, "small", gas ? "FUEL AHEAD" : "STOPS ALONG THE WAY");
    if (!list.length)
      add(
        results,
        "p",
        gas
          ? "No stations found within 1 mile of the next 25 miles."
          : "No matches nearby. Try other interests.",
      );
    else if (!gas)
      add(
        results,
        "p",
        "Some places require prepaid tickets or park passes. Check fees and hours before visiting." +
          (route.distance > 250000
            ? " Results sample six areas along this drive."
            : ""),
      );
    if (!gas && list.length > 30)
      list = Array.from(
        { length: 30 },
        (_, i) => list[Math.floor((list.length * i) / 30)],
      );
    list.forEach((v) => {
      let row = add(results, "div", ""),
        t = v.t;
      add(row, "strong", v.name);
      add(
        row,
        "sub",
        gas
          ? miles(v.d) + " drive"
          : [
              t.tourism ||
                t.historic ||
                t.natural ||
                t.boundary ||
                t.leisure ||
                "Stop",
              miles(v.offset) + " from route",
              t.fee === "yes" ? "Paid" : t.fee === "no" ? "Free" : "Check fees",
            ]
              .join(" · ")
              .replaceAll("_", " "),
      );
      add(row, "button", "View map", () => {
        fold(true);
        map.flyTo({ center: v.p, zoom: 15 });
        marker(v.p, gas ? "fuel" : "pin");
      });
      add(row, "button", "+ Add stop", () => {
        if (watch !== null) {
          from.point = pts[idx];
          from.value = "My location";
        }
        let upcoming = via
          .map((x) => ({ ...x, i: nearest(x.p, pts)[0] }))
          .filter((x) => x.i >= idx);
        plan([...upcoming, v].sort((a, b) => a.i - b.i));
      });
      if (!gas) {
        let link = t.website || t["contact:website"],
          valid = /^https?:\/\//i.test(link || "");
        let el = add(
          row,
          "a",
          valid ? "Website & tickets ↗" : "Search for tickets & info ↗",
        );
        el.href = valid
          ? link
          : "https://www.google.com/search?q=" +
            encodeURIComponent(
              v.name + " " + (t["addr:city"] || "") + " official site tickets",
            );
        el.target = "_blank";
        el.rel = "noopener noreferrer";
      }
    });
    if (road)
      add(results, "button", "Use route in Quick Nav", () => {
        road = false;
        $("prefs").hidden = true;
        $("quick").classList.add("on");
        $("trip").classList.remove("on");
        results.replaceChildren();
        $("mode").textContent = "ROUTE READY";
        updateAction();
        fit();
      });
    results.scrollIntoView({ block: "start" });
    if (watch === null) fit();
  } catch (e) {
    if (id === revision) tell("Stop search unavailable. " + e.message);
  }
}
$("fuel").onclick = () => discover(true);
$("settings").onclick = () => document.querySelector("dialog").showModal();
/** Apply one accent to CSS and WebGL because map layers cannot inherit CSS variables. */
function theme(color) {
  accent = color;
  localStorage.accent = color;
  document.documentElement.style.setProperty("--a", color);
  for (let id of ["glow", "line"])
    if (map.getLayer(id)) map.setPaintProperty(id, "line-color", color);
}
/** Reuse the same accessible color controls for presets and generated palettes. */
function swatches(id, colors) {
  $(id).replaceChildren();
  colors.forEach((c) => {
    let b = add($(id), "button", "", () => theme(c));
    b.style.background = c;
    b.title = c;
  });
}
const defaults = ["#a4ff45", "#51e5dc", "#ff9877", "#ff8cca", "#bb9fff"];
swatches("colors", defaults);
$("reset").onclick = () => {
  theme(defaults[0]);
  $("preview").hidden = true;
  $("palette").replaceChildren();
  $("file").value = "";
};
// Extract a palette without uploading or persisting the source image.
$("file").onchange = async () => {
  let f = $("file").files[0];
  if (!f) return;
  try {
    // Downsample locally. Saturated colors receive extra weight so backgrounds dominate less often.
    let img = await createImageBitmap(f),
      can = document.createElement("canvas");
    can.width = can.height = 64;
    let ctx = can.getContext("2d");
    ctx.drawImage(img, 0, 0, 64, 64);
    img.close();
    let pixels = ctx.getImageData(0, 0, 64, 64).data,
      buckets = {};
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      let rgb = [...pixels.slice(i, i + 3)],
        max = Math.max(...rgb),
        min = Math.min(...rgb),
        range = max - min;
      let key = rgb.map((x) => x >> 6).join("");
      let b = (buckets[key] ??= {
        score: 0,
        color: rgb
          .map((x) =>
            Math.round(range < 15 ? 220 : 128 + (124 * (x - min)) / range),
          )
          .map((x) => x.toString(16))
          .join(""),
      });
      b.score += range + 1;
    }
    let colors = [
      ...new Set(
        Object.values(buckets)
          .sort((a, b) => b.score - a.score)
          .map((b) => "#" + b.color),
      ),
    ].slice(0, 5);
    if (!colors.length) throw Error();
    $("preview").src = URL.createObjectURL(f);
    $("preview").hidden = false;
    swatches("palette", colors);
    theme(colors[0]);
  } catch {
    alert("Choose a readable image with visible colors.");
  }
};
/** Store only the unit preference and redraw estimates without refetching directions. */
function unit() {
  localStorage.unit = metric ? "km" : "mi";
  $("units").textContent = "Distance · " + (metric ? "Kilometers" : "Miles");
  if (route) stats();
}
$("units").onclick = () => {
  metric = !metric;
  unit();
};
unit();
document.documentElement.style.setProperty("--a", accent);
// A resized viewport can put the route under the panel. Keep GPS tracking independent.
window.addEventListener("resize", () =>
  requestAnimationFrame(() => {
    if (watch === null) fit();
  }),
);
