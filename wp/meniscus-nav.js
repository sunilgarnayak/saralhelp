/* SaralHelp Meniscus header nav — vanilla port of "Meniscus — Liquid Bottom Navigation Bar"
   (a free piece by Code and Chill, codeandchill.store; original React component saved at
   components/ui/meniscus-liquid-tab-bar.tsx). Mounted as the liquid-glass header's primary
   menu (replaces the .nv-item label links liquid-glass.js builds into #shPrimaryNav).

   Port of meniscus-liquid-tab-bar.tsx: the bar's top edge is a liquid surface and the current
   item is a bead the surface dips beneath. The dip is one parametric socket cut into a single
   SVG path that leans into the direction of travel and stretches with speed; one critically
   damped spring drives it (no overshoot). The bead can be dragged along the bar.

   Adaptations for a page menu (everything else is 1:1):
   - items are real links (the six pillars, liquid-glass.js order) instead of tabs: keyboard
     arrows move a roving focus and preview the bead, Enter/click navigates natively, the
     current page carries aria-current="page" (no tab roles without tabpanels);
   - drag is a scrub: it snaps the bead to the nearest desk and does not navigate;
   - light/dark follows html[data-theme] (CSS vars + JS-painted SVG stops);
   - hidden <= 900px like the old label nav (the drawer keeps handling phones). */
(function () {
  "use strict";

  var BASE = "https://saralhelp.com";
  /* Desk glyphs: Apple SF Symbols (Regular weight, filled outlines) fetched from the
     sfsymbols-svg mirror (SF Symbols 7 export); path data rounded to 2 decimals. */
  var ITEMS = [
    { key: "news", label: "News", href: BASE + "/news/", accent: "#ff5d5d",
      icon: { w: 76.14, h: 87.44, d: "M 7.07,21.94 L 7.07,46.32 Q 7.07,48.62 8.45,49.91 Q 9.84,51.2 12.31,51.2 L 18.84,51.2 L 18.84,65.05 Q 18.84,69.18 20.94,71.25 Q 23.03,73.33 27.2,73.33 L 60.71,73.33 Q 64.88,73.33 66.98,71.25 Q 69.07,69.18 69.07,65.05 L 69.07,22.39 Q 69.07,18.26 66.98,16.19 Q 64.88,14.12 60.71,14.12 L 14.87,14.12 Q 10.96,14.12 9.01,16.12 Q 7.07,18.13 7.07,21.94 Z M 10.87,21.94 Q 10.87,20.22 12.01,19.07 Q 13.15,17.92 14.87,17.92 Q 16.56,17.92 17.7,19.05 Q 18.84,20.17 18.84,21.94 L 18.84,47.39 L 12.68,47.39 Q 11.84,47.39 11.35,46.92 Q 10.87,46.45 10.87,45.63 Z M 21.53,17.92 L 60.63,17.92 Q 65.27,17.92 65.27,22.6 L 65.27,64.84 Q 65.27,69.52 60.63,69.52 L 27.26,69.52 Q 22.64,69.52 22.64,64.84 L 22.64,22.15 Q 22.64,19.68 21.53,17.92 Z M 30.12,57.26 Q 29.46,57.26 29.03,57.7 Q 28.6,58.14 28.6,58.76 Q 28.6,59.38 29.03,59.81 Q 29.46,60.24 30.12,60.24 L 57.84,60.24 Q 58.48,60.24 58.91,59.81 Q 59.34,59.38 59.34,58.76 Q 59.34,58.14 58.91,57.7 Q 58.48,57.26 57.84,57.26 Z M 30.12,47.39 Q 29.46,47.39 29.03,47.81 Q 28.6,48.23 28.6,48.86 Q 28.6,49.48 29.03,49.92 Q 29.46,50.36 30.12,50.36 L 57.84,50.36 Q 58.48,50.36 58.91,49.92 Q 59.34,49.48 59.34,48.86 Q 59.34,48.23 58.91,47.81 Q 58.48,47.39 57.84,47.39 Z M 31.82,27.46 Q 30.29,27.46 29.4,28.34 Q 28.51,29.22 28.51,30.74 L 28.51,37.19 Q 28.51,38.71 29.4,39.6 Q 30.29,40.48 31.82,40.48 L 39.04,40.48 Q 40.56,40.48 41.44,39.6 Q 42.32,38.71 42.32,37.19 L 42.32,30.74 Q 42.32,29.22 41.44,28.34 Q 40.56,27.46 39.04,27.46 Z M 47.37,37.49 Q 46.71,37.49 46.28,37.92 Q 45.85,38.35 45.85,38.95 Q 45.85,39.6 46.28,40.04 Q 46.71,40.48 47.37,40.48 L 57.81,40.48 Q 58.46,40.48 58.89,40.04 Q 59.32,39.6 59.32,38.95 Q 59.32,38.35 58.89,37.92 Q 58.46,37.49 57.81,37.49 Z M 47.37,27.46 Q 46.71,27.46 46.28,27.88 Q 45.85,28.29 45.85,28.92 Q 45.85,29.54 46.28,29.98 Q 46.71,30.42 47.37,30.42 L 57.81,30.42 Q 58.46,30.42 58.89,29.98 Q 59.32,29.54 59.32,28.92 Q 59.32,28.29 58.89,27.88 Q 58.46,27.46 57.81,27.46 Z" } },
    { key: "local", label: "Local", href: BASE + "/local/", accent: "#ff8a3d",
      icon: { w: 51.15, h: 82.48, d: "M 15.86,60.24 Q 15.86,62.26 16.61,64.02 Q 17.36,65.79 18.69,67.13 Q 20.02,68.47 21.79,69.23 Q 23.55,70 25.57,70 Q 27.61,70 29.37,69.23 Q 31.13,68.47 32.46,67.13 Q 33.79,65.79 34.55,64.02 Q 35.3,62.26 35.3,60.24 Q 35.3,57.92 34.31,55.95 Q 33.32,53.97 31.61,52.6 Q 29.91,51.24 27.71,50.77 L 27.71,23.22 Q 27.71,20.6 27.52,18.59 Q 27.33,16.59 27.01,15.23 Q 26.68,13.88 26.31,13.18 Q 25.93,12.48 25.57,12.48 Q 25.22,12.48 24.84,13.18 Q 24.45,13.88 24.13,15.24 Q 23.8,16.61 23.6,18.61 Q 23.4,20.6 23.4,23.22 L 23.4,50.77 Q 21.23,51.24 19.52,52.6 Q 17.81,53.97 16.83,55.95 Q 15.86,57.92 15.86,60.24 Z M 22.73,59.79 Q 24.08,59.79 25.06,60.78 Q 26.04,61.77 26.04,63.12 Q 26.04,64.47 25.06,65.46 Q 24.08,66.45 22.73,66.45 Q 21.85,66.45 21.09,66 Q 20.32,65.55 19.86,64.79 Q 19.4,64.02 19.4,63.12 Q 19.4,62.22 19.86,61.47 Q 20.32,60.71 21.09,60.25 Q 21.85,59.79 22.73,59.79 Z" } },
    { key: "finance", label: "Finance", href: BASE + "/finance/", accent: "#f5a524",
      icon: { w: 83.55, h: 72.92, d: "M 13.15,10.46 Q 10.12,10.46 8.59,11.93 Q 7.07,13.41 7.07,16.31 L 7.07,40.54 Q 7.07,43.46 8.59,44.92 Q 10.12,46.38 13.15,46.38 L 20.86,46.38 Q 23.87,46.38 25.42,44.92 Q 26.96,43.46 26.96,40.54 L 26.96,16.31 Q 26.96,13.41 25.42,11.93 Q 23.87,10.46 20.86,10.46 Z M 13.73,14.05 L 20.3,14.05 Q 21.87,14.05 22.54,14.72 Q 23.2,15.38 23.2,16.93 L 23.2,39.92 Q 23.2,41.49 22.54,42.14 Q 21.87,42.8 20.3,42.8 L 13.73,42.8 Q 12.16,42.8 11.49,42.14 Q 10.83,41.49 10.83,39.92 L 10.83,16.93 Q 10.83,15.38 11.49,14.72 Q 12.16,14.05 13.73,14.05 Z M 37.9,10.46 Q 34.89,10.46 33.37,11.93 Q 31.84,13.41 31.84,16.31 L 31.84,48.53 Q 31.84,51.46 33.37,52.93 Q 34.89,54.4 37.9,54.4 L 45.61,54.4 Q 48.64,54.4 50.18,52.93 Q 51.71,51.46 51.71,48.53 L 51.71,16.31 Q 51.71,13.41 50.18,11.93 Q 48.64,10.46 45.61,10.46 Z M 38.5,14.05 L 45.05,14.05 Q 46.64,14.05 47.3,14.72 Q 47.95,15.38 47.95,16.93 L 47.95,47.91 Q 47.95,49.48 47.3,50.14 Q 46.64,50.81 45.05,50.81 L 38.5,50.81 Q 36.91,50.81 36.25,50.14 Q 35.6,49.48 35.6,47.91 L 35.6,16.93 Q 35.6,15.38 36.25,14.72 Q 36.91,14.05 38.5,14.05 Z M 62.67,10.46 Q 59.64,10.46 58.12,11.93 Q 56.59,13.41 56.59,16.31 L 56.59,56.61 Q 56.59,59.53 58.12,60.99 Q 59.64,62.46 62.67,62.46 L 70.38,62.46 Q 73.41,62.46 74.95,60.99 Q 76.48,59.53 76.48,56.61 L 76.48,16.31 Q 76.48,13.41 74.95,11.93 Q 73.41,10.46 70.38,10.46 Z M 63.25,14.05 L 69.82,14.05 Q 71.39,14.05 72.06,14.72 Q 72.72,15.38 72.72,16.93 L 72.72,55.99 Q 72.72,57.56 72.06,58.21 Q 71.39,58.87 69.82,58.87 L 63.25,58.87 Q 61.68,58.87 61.02,58.21 Q 60.35,57.56 60.35,55.99 L 60.35,16.93 Q 60.35,15.38 61.02,14.72 Q 61.68,14.05 63.25,14.05 Z" } },
    { key: "schemes", label: "Schemes", href: BASE + "/schemes/", accent: "#14b8a6",
      icon: { w: 72.25, h: 93.44, d: "M 19.19,23.03 Q 15.68,23.03 14.06,24.66 Q 12.44,26.3 12.44,29.78 L 12.44,36.03 Q 12.44,36.89 11.84,37.51 L 7.41,41.96 Q 4.96,44.43 4.96,46.72 Q 4.96,49.01 7.41,51.46 L 11.84,55.92 Q 12.44,56.53 12.44,57.38 L 12.44,63.66 Q 12.44,67.16 14.06,68.77 Q 15.68,70.38 19.19,70.38 L 25.44,70.38 Q 26.32,70.38 26.92,70.98 L 31.37,75.41 Q 33.84,77.88 36.12,77.88 Q 38.39,77.88 40.86,75.41 L 45.31,70.98 Q 45.91,70.38 46.79,70.38 L 53.04,70.38 Q 56.55,70.38 58.17,68.75 Q 59.79,67.12 59.79,63.66 L 59.79,57.38 Q 59.79,56.53 60.39,55.92 L 64.82,51.46 Q 67.27,49.01 67.28,46.72 Q 67.29,44.43 64.82,41.96 L 60.39,37.51 Q 59.79,36.89 59.79,36.03 L 59.79,29.78 Q 59.79,26.28 58.16,24.65 Q 56.53,23.03 53.04,23.03 L 46.79,23.03 Q 45.91,23.03 45.31,22.43 L 40.86,18.03 Q 38.39,15.58 36.12,15.57 Q 33.84,15.55 31.37,18.03 L 26.92,22.43 Q 26.32,23.03 25.44,23.03 Z M 19.19,26.79 L 26.73,26.79 Q 27.33,26.79 27.81,26.61 Q 28.29,26.43 28.72,25.95 L 34.01,20.67 Q 34.91,19.77 35.51,19.48 Q 36.12,19.19 36.72,19.48 Q 37.32,19.77 38.22,20.67 L 43.51,25.95 Q 43.94,26.43 44.42,26.61 Q 44.9,26.79 45.53,26.79 L 53.04,26.79 Q 54.94,26.79 55.48,27.34 Q 56.03,27.89 56.03,29.78 L 56.03,37.32 Q 56.03,38.5 56.87,39.34 L 62.18,44.6 Q 63.06,45.5 63.36,46.11 Q 63.66,46.71 63.36,47.31 Q 63.06,47.91 62.18,48.81 L 56.87,54.1 Q 56.03,54.94 56.03,56.12 L 56.03,63.66 Q 56.03,65.53 55.48,66.08 Q 54.94,66.62 53.04,66.62 L 45.53,66.62 Q 44.3,66.62 43.51,67.46 L 38.22,72.77 Q 37.32,73.65 36.72,73.95 Q 36.12,74.25 35.51,73.95 Q 34.91,73.65 34.01,72.77 L 28.72,67.46 Q 27.93,66.62 26.73,66.62 L 19.19,66.62 Q 17.9,66.62 17.26,66.41 Q 16.63,66.19 16.41,65.56 Q 16.2,64.93 16.2,63.66 L 16.2,56.12 Q 16.2,54.94 15.36,54.1 L 10.05,48.81 Q 9.17,47.91 8.87,47.31 Q 8.57,46.71 8.87,46.11 Q 9.17,45.5 10.05,44.6 L 15.36,39.34 Q 16.2,38.5 16.2,37.32 L 16.2,29.78 Q 16.2,27.89 16.75,27.34 Q 17.29,26.79 19.19,26.79 Z M 33.13,33.56 Q 32.53,33.56 32.04,33.82 Q 31.56,34.07 31.11,34.65 L 23.96,43.33 Q 23.4,44.06 23.4,44.82 Q 23.4,45.61 23.93,46.15 Q 24.47,46.69 25.24,46.69 Q 25.72,46.69 26.14,46.49 Q 26.55,46.3 26.96,45.74 L 33.02,38.16 L 45.18,57.49 Q 45.87,58.54 46.84,58.54 Q 47.59,58.54 48.18,58.06 Q 48.77,57.58 48.77,56.8 Q 48.77,56.42 48.59,56.03 Q 48.4,55.64 48.21,55.3 L 35.04,34.65 Q 34.31,33.56 33.13,33.56 Z" } },
    { key: "education", label: "Education", href: BASE + "/education/", accent: "#38a5f8",
      icon: { w: 89.05, h: 112.64, d: "M 44.54,52.94 Q 42.8,52.92 41,53.37 Q 39.21,53.82 37,54.83 L 9.56,67.38 Q 8.31,67.93 7.69,68.94 Q 7.07,69.95 7.07,71.09 Q 7.07,72.23 7.69,73.25 Q 8.31,74.27 9.56,74.83 L 37,87.38 Q 39.21,88.39 41,88.84 Q 42.8,89.29 44.54,89.27 Q 46.26,89.29 48.06,88.84 Q 49.87,88.39 52.08,87.38 L 79.51,74.83 Q 80.74,74.27 81.36,73.25 Q 81.98,72.23 81.98,71.09 Q 81.98,69.95 81.36,68.94 Q 80.74,67.93 79.51,67.38 L 52.08,54.83 Q 49.87,53.82 48.06,53.37 Q 46.26,52.92 44.54,52.94 Z M 44.54,56.68 Q 45.96,56.68 47.38,57.04 Q 48.81,57.41 50.62,58.24 L 76.66,70.13 Q 77.41,70.47 77.41,71.09 Q 77.41,71.74 76.66,72.08 L 50.62,83.94 Q 48.81,84.78 47.38,85.14 Q 45.96,85.51 44.54,85.51 Q 43.12,85.51 41.68,85.14 Q 40.24,84.78 38.44,83.94 L 12.42,72.08 Q 11.64,71.74 11.64,71.09 Q 11.64,70.47 12.42,70.13 L 38.44,58.24 Q 40.24,57.41 41.68,57.04 Q 43.12,56.68 44.54,56.68 Z M 18.22,50.32 L 18.22,64.73 L 22.04,64.73 L 22.04,50.32 Q 22.04,48.28 23.59,46.3 Q 25.14,44.32 28.07,42.72 Q 31,41.12 35.16,40.17 Q 39.32,39.21 44.54,39.21 Q 49.74,39.21 53.89,40.17 Q 58.05,41.12 60.98,42.72 Q 63.92,44.32 65.47,46.3 Q 67.03,48.28 67.03,50.32 L 67.03,64.73 L 70.83,64.73 L 70.83,50.32 Q 70.83,47.46 69.01,44.83 Q 67.18,42.2 63.74,40.11 Q 60.31,38.03 55.45,36.81 Q 50.6,35.6 44.54,35.6 Q 38.48,35.6 33.61,36.81 Q 28.75,38.03 25.31,40.11 Q 21.87,42.2 20.04,44.83 Q 18.22,47.46 18.22,50.32 Z M 44.62,68.11 Q 43.12,68.11 41.8,68.51 Q 40.48,68.92 39.66,69.6 Q 38.84,70.28 38.84,71.11 Q 38.84,71.93 39.66,72.6 Q 40.48,73.26 41.8,73.66 Q 43.12,74.06 44.62,74.06 Q 46.13,74.06 47.44,73.66 Q 48.75,73.26 49.55,72.6 Q 50.36,71.93 50.36,71.11 Q 50.36,70.28 49.55,69.6 Q 48.75,68.92 47.44,68.51 Q 46.13,68.11 44.62,68.11 Z M 27.41,60.91 L 24.28,62.56 L 42.95,72.04 L 44.26,69.57 Z M 24.28,34.27 L 24.28,62.46 L 27.41,60.91 L 27.41,34.27 Z M 22.11,34.05 Q 22.11,35.58 23.01,36.48 Q 23.91,37.38 25.46,37.38 L 26.21,37.38 Q 27.74,37.38 28.65,36.48 Q 29.56,35.58 29.56,34.05 L 29.56,26.71 Q 29.56,25.16 28.65,24.26 Q 27.74,23.35 26.21,23.35 L 25.46,23.35 Q 23.91,23.35 23.01,24.26 Q 22.11,25.16 22.11,26.71 Z" } },
    { key: "travel", label: "Travel", href: BASE + "/travel/", accent: "#7c6cf0",
      icon: { w: 65.94, h: 87.1, d: "M 38.63,14.82 Q 36.91,14.82 36.12,16.05 Q 35.32,17.27 34.74,19.23 L 28.81,39.4 L 8.46,45.35 Q 6.57,45.93 5.41,46.72 Q 4.25,47.5 4.25,49.2 Q 4.25,50.57 5.31,51.56 Q 6.36,52.55 7.99,53.17 L 56.14,71.59 Q 56.98,71.91 57.71,72.09 Q 58.44,72.27 59.06,72.27 Q 60.29,72.27 60.98,71.56 Q 61.68,70.86 61.68,69.63 Q 61.68,69.01 61.51,68.28 Q 61.34,67.55 61.02,66.71 L 42.67,18.78 Q 41.98,16.93 40.98,15.88 Q 39.98,14.82 38.63,14.82 Z M 29.88,43.01 L 50.51,63.64 Q 51.13,64.26 51.97,64.98 Q 52.81,65.7 53.7,66.41 Q 54.59,67.12 55.37,67.74 Q 54.1,67.16 52.73,66.5 Q 51.37,65.85 49.95,65.31 L 10.1,50.19 Q 9.67,50.04 9.53,49.88 Q 9.39,49.71 9.39,49.52 Q 9.39,49.35 9.55,49.21 Q 9.71,49.07 10.23,48.92 Z M 38.97,19.92 Q 39.17,19.92 39.32,20.09 Q 39.47,20.26 39.62,20.69 L 54.74,60.54 Q 55.3,61.96 55.96,63.34 Q 56.61,64.71 57.19,65.98 Q 56.57,65.21 55.85,64.3 Q 55.13,63.4 54.4,62.55 Q 53.67,61.7 53.07,61.1 L 32.42,40.46 L 38.35,20.8 Q 38.5,20.28 38.64,20.1 Q 38.78,19.92 38.97,19.92 Z" } },
  ];


  /* Palettes from the component's PALETTE map (light plate tinted to stay readable on the
     glass capsule; dark keeps the component's values). */
  var LIGHT = { plateHi: "#ffffff", plateLo: "#e9edf5" };
  var DARK = { plateHi: "#1b1529", plateLo: "#0c0814", rimHi: 0.6, rimLo: 0.06 };

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  /* Half-width of a socket built from a shoulder of radius s tangent to the top edge and a
     bowl of radius rb centred at (·, by): external tangency. */
  var reach = function (s, rb, by) { return Math.sqrt(Math.max((s + rb) * (s + rb) - (s - by) * (s - by), 1)); };

  var hexRgb = function (s) {
    var h = s.trim().replace("#", "");
    var n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  var mixRgb = function (a, b, t) {
    return Math.round(a[0] + (b[0] - a[0]) * t) + " " + Math.round(a[1] + (b[1] - a[1]) * t) + " " +
      Math.round(a[2] + (b[2] - a[2]) * t);
  };

  /* One closed path. Along the top edge (the liquid surface, g.top) the flat run is
     interrupted by a socket of three tangent arcs: a convex shoulder down, a concave bowl
     that wraps the bead, and a shoulder back up. The two shoulder radii are independent;
     that is where the liquid lives. Bottom corners are clipped to the pill by CSS. */
  function socketPath(g, bx, rb, sL, sR) {
    var W = g.W, H = g.H, R = g.R, top = g.top || 0, by = top;
    var n = function (v) { return v.toFixed(2); };
    var wing = function (s, side) {
      var L = s + rb;
      var sx = bx + side * reach(s, rb, by);
      return { sx: sx, tx: sx + ((bx - sx) / L) * s, ty: s + ((by - s) / L) * s };
    };
    var A = wing(sL, -1), B = wing(sR, 1);
    var a0 = Math.atan2(A.ty - by, A.tx - bx), a1 = Math.atan2(B.ty - by, B.tx - bx);
    var sweep = ((a0 - a1) * 180) / Math.PI;
    while (sweep < 0) sweep += 360;
    var large = sweep > 180 ? 1 : 0;
    return (
      "M0 " + n(top + R) + "A" + n(R) + " " + n(R) + " 0 0 1 " + n(R) + " " + n(top) +
      "L" + n(clamp(A.sx, R, W - R)) + " " + n(top) +
      "A" + n(sL) + " " + n(sL) + " 0 0 1 " + n(A.tx) + " " + n(A.ty) +
      "A" + n(rb) + " " + n(rb) + " 0 " + large + " 0 " + n(B.tx) + " " + n(B.ty) +
      "A" + n(sR) + " " + n(sR) + " 0 0 1 " + n(clamp(B.sx, R, W - R)) + " " + n(top) +
      "L" + n(W - R) + " " + n(top) + "A" + n(R) + " " + n(R) + " 0 0 1 " + n(W) + " " + n(top + R) +
      "L" + n(W) + " " + n(H - R) + "A" + n(R) + " " + n(R) + " 0 0 1 " + n(W - R) + " " + n(H) +
      "L" + n(R) + " " + n(H) + "A" + n(R) + " " + n(R) + " 0 0 1 0 " + n(H - R) + "Z"
    );
  }

  /* Which desk is this page? Same mapping as liquid-glass.js ("/" reads as News). */
  var path = location.pathname.replace(/\/+$/, "") || "/";
  var activeKey = null;
  ITEMS.forEach(function (it) {
    var p = it.href.replace(BASE, "").replace(/\/+$/, "");
    if (path === p) activeKey = it.key;
  });
  if (path === "/") activeKey = "news";
  var beadIdx = 0;
  ITEMS.forEach(function (it, i) { if (it.key === activeKey) beadIdx = i; });

  function reduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function mount(nav) {
    /* Mutable animation state lives outside the DOM: the spring runs on rAF. */
    var geo = { W: 0, H: 0, R: 17, D: 56, RB: 34, S: 12, slots: [], span: 80 };
    var sim = { x: 0, v: 0, target: 0, dragging: false, raf: 0, last: 0 };
    var drag = { pid: -1, startX: 0, suppress: false };
    var STIFFNESS = 140, LIQUID = 1;
    var accents = ITEMS.map(function (it) { return hexRgb(it.accent); });
    var curI = beadIdx; // roving focus / bead home

    var uid = "mn" + Math.random().toString(36).slice(2, 8);
    nav.classList.add("mn-host");
    nav.innerHTML = "";

    var dock = document.createElement("div");

    /* Full-header mode: the liquid plate IS the header capsule surface (logo and actions
       ride on it; the desks' bead dips into the surface). Falls back to the standalone
       nested plate when the capsule markup is missing. */
    var capsule = nav.closest ? nav.closest(".v1-capsule") : null;
    var FULL = !!capsule;
    var INSET = 10; // surface line below the capsule top: headroom for the bead's upper half
    if (FULL) {
      capsule.classList.add("mn-capsule");
      dock.classList.add("mn-full");
    }

    dock.className = "mn-dock" + (FULL ? " mn-full" : "");
    dock.innerHTML =
      '<span class="mn-under" aria-hidden="true"></span>' +
      '<svg class="mn-plate" aria-hidden="true" focusable="false" preserveAspectRatio="none">' +
      "<defs>" +
      '<linearGradient id="' + uid + 'p" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0"/><stop offset="1"/></linearGradient>' +
      '<linearGradient id="' + uid + 'r" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0"/><stop offset="1"/></linearGradient>' +
      "</defs>" +
      '<path class="mn-path" fill="url(#' + uid + 'p)" stroke="url(#' + uid + 'r)" stroke-width="1"/>' +
      "</svg>" +
      '<span class="mn-bead" aria-hidden="true"></span>';
    var pathEl = dock.querySelector(".mn-path");
    var svg = dock.querySelector(".mn-plate");
    var bead = dock.querySelector(".mn-bead");
    var stops = dock.querySelectorAll("linearGradient stop");
    var stHi = stops[0], stLo = stops[1], rHi = stops[2], rLo = stops[3];

    /* Theme: the plate/rim stops are attributes (safe everywhere); the rest is CSS vars.
       Light rim is a cool ink hairline (white-on-white glass would hide the socket edge);
       dark keeps the component's white rim. */
    function paintChrome() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      var p = dark ? DARK : LIGHT;
      stHi.setAttribute("stop-color", p.plateHi);
      stLo.setAttribute("stop-color", p.plateLo);
      rHi.setAttribute("stop-color", dark ? "#ffffff" : "#35415c");
      rHi.setAttribute("stop-opacity", dark ? p.rimHi : 0.16);
      rLo.setAttribute("stop-color", dark ? "#ffffff" : "#35415c");
      rLo.setAttribute("stop-opacity", dark ? p.rimLo : 0.02);
    }
    paintChrome();
    if (window.MutationObserver) {
      new MutationObserver(paintChrome).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    var row = document.createElement("div");
    row.className = "mn-row";
    var items = ITEMS.map(function (it, i) {
      var a = document.createElement("a");
      a.className = "mn-item";
      a.href = it.href;
      a.style.setProperty("--mn-accent", it.accent);
      a.tabIndex = -1;
      a.innerHTML =
        '<svg class="mn-icon mn-icon-sf" viewBox="0 0 ' + it.icon.w + " " + it.icon.h +
        '" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet"><path d="' + it.icon.d + '"/></svg>' +
        '<span class="mn-label">' + it.label + "</span>";
      if (i === beadIdx) a.setAttribute("aria-current", "page");
      row.appendChild(a);
      return a;
    });
    dock.appendChild(row);
    nav.appendChild(dock);

    function syncTabIndex() {
      items.forEach(function (el, i) { el.tabIndex = i === curI ? 0 : -1; });
    }
    syncTabIndex();

    function paint() {
      if (!geo.slots.length) return;
      /* q = signed speed, -1..1. The trailing shoulder draws out long, the leading one
         tightens, so the socket smears behind the weight in it. */
      var q = clamp(sim.v / 1100, -1, 1) * (sim.dragging ? 0.5 : 1) * LIQUID;
      var mag = Math.abs(q);
      var sL = clamp(geo.S * (1 + 0.06 * mag + 0.4 * q), geo.S * 0.55, geo.S * 2.1);
      var sR = clamp(geo.S * (1 + 0.06 * mag - 0.4 * q), geo.S * 0.55, geo.S * 2.1);
      pathEl.setAttribute("d", socketPath(geo, sim.x, geo.RB, sL, sR));
      /* Volume-preserving squash along the travel. */
      var sx = 1 + 0.06 * Math.min(mag, 1);
      bead.style.transform = "translate3d(" + sim.x.toFixed(2) + "px,0,0) scale(" + sx.toFixed(3) + "," + (1 / sx).toFixed(3) + ")";
      /* Icons rise into the bead as it passes over them. */
      var near = 0, nd = Infinity;
      geo.slots.forEach(function (slot, i) {
        var dx = Math.abs(sim.x - slot);
        if (dx < nd) { nd = dx; near = i; }
        items[i].style.setProperty("--mn-t", smooth(clamp(1 - dx / (geo.span * 0.55), 0, 1)).toFixed(3));
      });
      var side = sim.x >= geo.slots[near] ? 1 : -1;
      var other = clamp(near + side, 0, geo.slots.length - 1);
      var t = other === near ? 0 : clamp(Math.abs(sim.x - geo.slots[near]) / geo.span, 0, 1);
      dock.style.setProperty("--mn-glow", mixRgb(accents[near], accents[other], t));
    }

    function loop(now) {
      sim.raf = 0;
      var dt = Math.min((now - sim.last) / 1000, 1 / 30);
      sim.last = now;
      /* Critically damped (zeta = 1): it arrives without overshoot or wobble. */
      var K = sim.dragging ? 900 : STIFFNESS;
      var C = 2 * Math.sqrt(K);
      var step = dt;
      while (step > 0) {
        var h = Math.min(step, 1 / 240);
        sim.v += (-K * (sim.x - sim.target) - C * sim.v) * h;
        sim.x += sim.v * h;
        step -= h;
      }
      if (Math.abs(sim.x - sim.target) > 0.05 || Math.abs(sim.v) > 0.6 || sim.dragging) {
        paint();
        sim.raf = requestAnimationFrame(loop);
      } else {
        sim.x = sim.target;
        sim.v = 0;
        paint();
      }
    }
    function run() {
      if (sim.raf) return;
      sim.last = performance.now();
      sim.raf = requestAnimationFrame(loop);
    }
    function jumpTo(to, animate) {
      sim.target = to;
      if (!animate || (reduced() && !sim.dragging)) {
        sim.x = to;
        sim.v = 0;
        paint();
        return;
      }
      run();
    }

    /* Every dimension is derived from the measured bar. In full-header mode the dock is the
       whole capsule: the desk track is inset between the logo and the action cluster, and
       the surface sits INSET below the capsule top so the bead's upper half stays on-page. */
    function measure() {
      var r = dock.getBoundingClientRect();
      var W = Math.round(r.width), H = Math.round(r.height);
      if (W < 40 || H < 30) return false;
      if (FULL) {
        var left = capsule.querySelector(".v1-left");
        var right = capsule.querySelector(".v1-actions");
        if (left && right) {
          var lr = left.getBoundingClientRect(), ar = right.getBoundingClientRect();
          var padL = Math.max(Math.round(lr.right - r.left) + 18, 26);
          var padR = Math.max(Math.round(r.right - ar.left) + 18, 26);
          row.style.paddingInline = padL + "px " + padR + "px";
        }
      }
      geo.slots = items.map(function (t) {
        var b = t.getBoundingClientRect();
        return b.left - r.left + b.width / 2;
      });
      geo.span = geo.slots.length > 1 ? geo.slots[1] - geo.slots[0] : W;
      geo.W = W;
      geo.H = H;
      geo.R = clamp(H * 0.2, 13, 20);
      var plateH = FULL ? H - INSET : H;
      var D = Math.min(plateH * 0.68, geo.span * 0.78);
      var room = geo.slots[0] - geo.R - 6;
      for (var k = 0; k < 3; k++) {
        var hw = reach(D * 0.22, D / 2 + 6, geo.top || 0);
        if (hw <= room) break;
        D *= room / hw;
      }
      geo.D = Math.max(Math.round(D), 30);
      geo.S = geo.D * 0.22;
      geo.RB = geo.D / 2 + 6;
      geo.top = FULL ? INSET : 0;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      dock.style.setProperty("--mn-bead", geo.D + "px");
      dock.style.setProperty("--mn-rise", (H / 2 - geo.top).toFixed(1) + "px");
      dock.style.setProperty("--mn-r", geo.R.toFixed(1) + "px");
      return true;
    }

    function layout() {
      if (!measure()) return;
      if (sim.raf) cancelAnimationFrame(sim.raf);
      sim.raf = 0;
      sim.x = sim.target = geo.slots[curI];
      sim.v = 0;
      paint();
      dock.classList.add("is-ready");
    }
    if ("ResizeObserver" in window) new ResizeObserver(layout).observe(dock);
    else addEventListener("resize", layout);
    layout();

    /* Keyboard: roving focus (arrows/Home/End preview the bead), links navigate on Enter. */
    row.addEventListener("keydown", function (e) {
      var step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 :
        e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      var next = null;
      if (step) next = (curI + step + ITEMS.length) % ITEMS.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = ITEMS.length - 1;
      else return; // Enter/Space activate the link natively
      e.preventDefault();
      curI = next;
      syncTabIndex();
      items[next].focus();
      jumpTo(geo.slots[next], true);
    });
    row.addEventListener("focusin", function (e) {
      var i = items.indexOf(e.target);
      if (i < 0 || i === curI) return;
      curI = i;
      syncTabIndex();
      jumpTo(geo.slots[i], true);
    });

    /* Click: navigation is native; a drag release must not also navigate. */
    row.addEventListener("click", function (e) {
      if (drag.suppress) { e.preventDefault(); }
    });

    /* Drag the bead: the surface follows the finger and snaps on release. */
    dock.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      drag.pid = e.pointerId;
      drag.startX = e.clientX;
    });
    dock.addEventListener("pointermove", function (e) {
      if (e.pointerId !== drag.pid) return;
      if (!sim.dragging && Math.abs(e.clientX - drag.startX) < 7) return;
      if (!sim.dragging) {
        sim.dragging = true;
        drag.suppress = true;
        row.setAttribute("data-dragging", "");
        dock.setPointerCapture(drag.pid);
      }
      e.preventDefault();
      sim.target = clamp(e.clientX - dock.getBoundingClientRect().left, geo.slots[0], geo.slots[geo.slots.length - 1]);
      run();
    });
    function release(e) {
      if (e.pointerId !== drag.pid) return;
      drag.pid = -1;
      if (!sim.dragging) return;
      sim.dragging = false;
      row.removeAttribute("data-dragging");
      var near = 0, nd = Infinity;
      geo.slots.forEach(function (slot, i) {
        var dist = Math.abs(sim.target - slot);
        if (dist < nd) { nd = dist; near = i; }
      });
      curI = near;
      syncTabIndex();
      jumpTo(geo.slots[near], true);
      setTimeout(function () { drag.suppress = false; }, 0);
    }
    dock.addEventListener("pointerup", release);
    dock.addEventListener("pointercancel", release);
  }

  /* liquid-glass.js fills #shPrimaryNav with the label links first; wait for that (or give
     up waiting after ~4s and take over an empty nav), then swap the menu. */
  var tries = 0;
  (function boot() {
    var nav = document.getElementById("shPrimaryNav");
    if (nav && (nav.childNodes.length || tries >= 80)) {
      try { mount(nav); } catch (err) { /* keep the old label nav on any failure */ }
      return;
    }
    if (++tries <= 80) setTimeout(boot, 50);
  })();
})();
