# Find Routes - journey planner on `/travel/` (design, 2026-12-22)

**Intent.** Answer "How do I get from A to B?" for an India traveller: real options across Train, Road (self-drive) and Flight, ranked deterministically as **Fastest**, **Most economical** and **Balanced**. The reader picks one card, sees the plan drawn on a real map with an animated route and a step-by-step itinerary ("every possible procedure" for that journey). No AI, no invented numbers. Sits on live `/travel/` in the site's Fluent 2 + liquid-glass / departures-board visual family.

**Goals.** One search box answers the route question; options are computed from real data sources; the selected plan shows map + timeline + booking/procedure steps; light/dark; accessible; fast (map loads only when a plan is opened).

**Non-goals.** No booking/payments; no bus mode in v1 (no free reliable source); no standalone tool URL or indexable query pages (state is in-page only); no AI recommendations; no invented fares, tolls, timings or rules.

## Modes and data sources

| Mode | Journey data | Cost | Status |
|---|---|---|---|
| Train | existing `saralhelp-rail.php` `/rail/between` (erail, already live) - direct trains + duration + run-days + seat snapshot | real per-class fare via `/routes/fare` (parsed from erail `getTrains.aspx` field 41, verified live 2026-12-22: e.g. 12801 BBS->NDLS SL 782 / 3A 1990 / 2A 2830); cheapest class the train carries; if no fare returned the train says "see IRCTC" and is excluded from cost ranking | proxy + fare endpoint verified |
| Road (car) | OSRM driving route (`router.project-osrm.org`) via `/routes/road` - distance, duration, full geometry for the map | `distance / mileage x fuel price`; mileage and fuel price are editable inputs (mileage prefilled with a clearly labelled example 15 km/L; fuel price prefilled from `/wp-json/shw/v1/prices` for the covered city nearest the origin, labelled with its city + date); total fuel split by travellers for per-person comparison; tolls excluded with a one-line note + NHAI link | OSRM verified reachable (Mumbai->Pune 144.7 km / 121 min) |
| Flight | **owner choice (2026-12-22):** outbound Skyscanner deep link (`skyscanner.co.in/transport/flights/<fromIATA>/<toIATA>/<YYMMDD>/?adultsv2=<n>&cabinclass=economy&childrenv2=&ref=home&rtn=0&outboundaltsenabled=false&inboundaltsenabled=false`) prefilled from the chosen places' nearest IATA airports, date and travellers. No in-page flight price/time. Flights are **not candidates** in the rankings. | none | Skyscanner website verified reachable; no API key |

**Places / autocomplete (no external call at runtime).** Static India dataset built at deploy time (`wp/routes-places.v1.json` -> R2 `media/site/routes-places.v1.json`): GeoNames India populated places (CC-BY, lat/lon, population) + Indian airports filtered from `wp/airports-in.json` (OpenFlights ODbL) + the verified OpenFlights row for Hyderabad Rajiv Gandhi International (`HYD`, missing from the India subset) + station entries from `wp/stations-compact.json`. Excluded military airfields (Air Force Station / Air Base). Each place: `{id, kind: city|station, label, region, lat, lon, pop?, stationCodes[], code?, iata?, iataKm?}`.

**Map.** Leaflet 1.9.4 (BSD-2, self-hosted on R2 as `media/site/leaflet.v1.js` + `leaflet.v1.css`) + OpenStreetMap raster tiles with attribution (`&copy; OpenStreetMap contributors`), loaded lazily only when a plan is opened. Road plans draw the real OSRM polyline; train plans draw a labelled schematic arc. No default Leaflet marker image dependency (circle markers only). Upgradable later to MapLibre/OpenFreeMap vector tiles without changing the section.

## Ranking (deterministic, no AI)

Candidates: Train (fastest direct train + cheapest direct train by known fare, deduplicated) and Road (one). Every candidate has `totalTime` (source duration + the stated per-mode buffer) and `totalCost` per person (when known).

- **Fastest** = lowest `totalTime`.
- **Most economical** = lowest `totalCost` among candidates with a known cost.
- **Balanced** = lowest `0.5 * normTime + 0.5 * normCost` (min-max normalised across candidates with both values); tie-break Fastest.
- Buffers: Train +30 min station buffer; Road +0; Flight not ranked (outbound link only).
- A "How we rank" details block prints the formula, the buffers and that flights are excluded because live flight data is not fetched.
- Cards deduplicate winners (a candidate winning several badges appears once with all badges); up to 3 cards; unfilled slots show the next-best candidate badged "Runner-up".

## Section anatomy (`#find-routes`, top of `/travel/` inside `.sh-page-container`, before `#train`)

1. **Header** - one H2 "Find Routes", one-line dek, one honesty line (sources + date).
2. **Planner form** - From / To comboboxes (local autocomplete, keyboard + ARIA listbox), swap button, journey date (defaults to today), Travellers (1-9, default 1), editable road assumptions (fuel price + mileage, labelled), "Find routes" button. Inline validation and human error states.
3. **Option cards** - up to three ranking cards: badges (`Fastest` / `Most economical` / `Balanced` / `Runner-up`), mode chip with SVG glyph, duration, cost per person, one-line reason. Real buttons (`aria-pressed`), selected state clear. Below them an "All modes" strip lists every mode found (fastest/cheapest train, road, and the outbound Skyscanner flight link). On phones cards sit in a horizontal snap row.
4. **Plan panel** (appears after search) - split view: animated map + itinerary timeline. Steps come from real data (e.g. train 12801, dep/arr, duration, cheapest class fare, runs-days; drive distance, OSRM duration, fuel maths) plus a short "Before you go" list of fixed official facts (reach station 30 min early, carry original ID, book on IRCTC / NHAI toll note). Booking channel links: IRCTC train search for trains, Skyscanner for flights, none for self-drive.
5. **States** - loading skeleton, empty (no direct train / no route), error with retry, reduced-motion variant (no draw animation), no-GPU class fallback.

## Visual direction

Same family as the live `/travel/` page - ink + teal accents, Fluent glass panels and the dark LED-station departures-board language already used by the between-stations board. Find Routes reads as a **Route Board**: a board-head strip with origin -> destination (station-display style), three ticket-stub option cards with a colour-coded mode rule (rail teal, road amber, air blue), then the plan stage: map in a glass frame with an animated route draw and the itinerary as a vertical timeline with the same hairline nodes/typography as the live train timeline. All tokens are CSS variables (light + dark); `prefers-reduced-motion` disables the route draw and reveals; `sh-no-gpu` falls back to flat panels; text contrast AA everywhere. Scope: `.shfr` namespace only.

## Frontend files

- `wp/find-routes.css` -> R2 `media/site/find-routes.v1.css` (page-level, new family; scoped `.shfr-`).
- `wp/find-routes.js` -> R2 `media/site/find-routes.v1.js` (vanilla, like `travel-rail.js`; no framework; no AI).
- `wp/leaflet.v1.js` + `wp/leaflet.v1.css` -> R2 `media/site/leaflet.v1.js` + `leaflet.v1.css` (Leaflet 1.9.4, loaded lazily on first plan open).
- `wp/routes-places.v1.json` -> R2 `media/site/routes-places.v1.json`.

## Backend (new `mu-plugins/saralhelp-routes.php`)

- `GET /wp-json/saralhelp/v1/routes/road?fl=&fo=&tl=&to=` - validates coords (India-bounded lat 6-38, lon 68-98, finite), calls OSRM `route/v1/driving` with a real UA, caches by rounded coordinate pair (3 decimals, 12 h), throttled, returns `{ok, km, minutes, geometry: [[lat,lon],...] simplified <= ~400 points, source: {name,url,checked}}` or `{ok:false,error}`. Errors never leak upstream names.
- `GET /wp-json/saralhelp/v1/routes/fare?from=&to=` - one erail `getTrains.aspx` call per station pair (24 h cache, throttled), parses each train's class mask (field 21) + field 41 fares into `{ok, from, to, trains: {"12801": {classes:[{code,label,fare}], minClass, minFare, minLabel}}, source}`; when upstream fails returns `{ok:false, error:"source-failed"}` and the UI says "see IRCTC" (honest fallback).
- Existing `/rail/between` is reused unchanged. Fuel-price default reuses existing `/wp-json/shw/v1/prices` (goodreturns.in sourced, with date).
- No flight endpoint and no flight API key (owner decision 2026-12-22).

## Placement & shell changes

- New `<section id="find-routes" class="shfr">` inserted in **page 20** content inside `.sh-page-container` right before `#train`, plus page-level `<link>`/deferred `<script>` refs to `find-routes.v1.css` / `find-routes.v1.js` (versions re-read from live page 20 before editing; backup first).
- `wp/section-nav.js` bump v22 -> `section-nav.v23.js` (snippet #29 post + option + `rebuild_cache()`) so the `/travel/` "Find Routes" chip points to `#find-routes` (other four chips unchanged; Train/Flight/Bus/Destinations left as currently live).
- No change to `travel-rail.js`, `travel-tools.*`, `travel-helpline.*`, `travel-hero.*`, `travel-flights.*`.

## Builder-check resolutions (updated 2026-12-22)

1. **Per person.** Travellers field (1-9, default 1). Train prices per person; road fuel total divided by travellers for comparison and both shown. Fuel price default from `/wp-json/shw/v1/prices` (petrol, nearest covered city, labelled); editable. Mileage editable, default labelled as an example. Tolls excluded; NHAI link (`https://nhai.gov.in/`, verified 200).
2. **Place -> station code.** City resolves to its primary station via `stationCodes[]`; rail fan-out over primary pair first, <=2 alternates per side only if zero trains, max 4 extra `/rail/between` calls, cached 2 h upstream. "No direct train" only after all fail. City coordinates drive markers.
3. **Train cost class.** Cheapest fare class the train actually carries (from field 41 + class mask), labelled (e.g. "GN - cheapest class"); other classes bookable on IRCTC. No fare -> train stays eligible for Fastest, excluded from cost ranking.
4. **Card semantics.** Candidates = fastest train + cheapest train (deduped) + road. Three badges over candidates; cards dedupe; unfilled slots show next-best "Runner-up"; "All modes" strip always lists every mode found including the Skyscanner flight link. If fewer than 2 known-cost candidates, Balanced is over those with values and the reason line says which dimensions were comparable.
5. **Date.** Always filled (defaults today), used by every mode: train filter = days mask includes that weekday; if none run that day, show the fastest train that does and state its next running day; Skyscanner link uses YYMMDD date; road ignores it.
6. **Flights (owner decision 2026-12-22).** Outbound Skyscanner deep link only; no flight price/time in-page; flights are not ranking candidates. If a place has no IATA airport, the flight row says "No airport in dataset" instead of guessing.
7. **Fuel recompute.** Changing fuel price/mileage after a search reranks cards and refreshes the selected road plan from cached OSRM data (no second road call).
8. **Time buffers.** Train = reported duration + 30 min; Road = OSRM drive time + 0. Printed in "How we rank". Flight excluded.

## Verification

- Rendered Playwright at 1440 / 768 / 375 / 320, light + dark: full flow From -> To -> date -> travellers -> ranking cards -> select each -> map + timeline; 0 console errors; 0 horizontal overflow; axe-core 0 violations; keyboard-only flow (combobox, swap, search, cards, collapse); reduced motion; no-GPU class.
- Live proxy checks for real routes (Pune->Delhi, short route, invalid pair) verifying source fields/cache.
- Performance: small deferred files; Leaflet + tiles load only on plan open; map box has fixed aspect ratio (no CLS).
- No new indexable URLs: no query params added to page URL; indexation untouched; section is server-rendered HTML.

## Owner decisions (resolved 2026-12-22)

1. **Flight data:** outbound Skyscanner deep link, no flight API/key. (Supersedes earlier SerpApi/Amadeus notes.)
2. **Map provider:** Leaflet 1.9.4 self-hosted + OpenStreetMap raster tiles (no key). (Supersedes earlier Mapbox/MapTiler open question.)

## 2026-12-22 owner follow-up: the free four-piece map stack (D-106)
- **Map:** MapLibre GL JS 5.9.0 (BSD-3) self-hosted on R2 as `media/site/maplibre.v1.js` + `.css`, loading OpenFreeMap `positron` (light) / `dark` (dark) vector styles. Route line = a GeoJSON `LineString` layer with a casing + main line; train plans keep a dashed schematic arc.
- **Address search:** Photon (OpenStreetMap) through the same-origin proxy `/wp-json/saralhelp/v1/routes/place` (`q`, optional bias lat/lon, India bbox, cached 12 h, 30/min per IP). Local dataset results stay first; Photon adds addresses, POIs, streets and villages. "Use my location" uses `navigator.geolocation` + `/wp-json/saralhelp/v1/routes/reverse` (cached 6 h, 20/min).
- **Directions:** OSRM `steps=true` returns the turn sequence (`name`, maneuver `type`/`modifier`/`exit`, distance, duration) inside `/routes/road`; the road plan renders it as a collapsible turn-by-turn list (max 120 steps, `stepsTruncated` flag).
- **Retired:** Leaflet 1.9.4 is no longer referenced by `#find-routes`; assets remain on R2 but are unused by this section.
- **Contract unchanged:** same Fastest / Most economical / Balanced ranking, same "How we rank" copy, same flight Skyscanner link, same per-person cost maths.

## 2026-12-22 owner follow-up: all India Post offices (D-107)
- **Why:** the previous place set was cities + stations, so villages appeared only when OSM/Photon had them. The owner asked for "even a small village".
- **Now:** `routes-places.v3.json` adds **153,609 India Post offices** (Department of Posts / data.gov.in, GODL-India, fetched 2026-12-22). Postal rows are compact `[officeName, pincode, lat, lon]` plus a `pins` map for district/state.
- **UI:** post offices surface as "office" suggestions after cities/stations, with district + PIN. Selecting one auto-attaches the nearest railway station codes and nearest airport, so train/flight options still work.
