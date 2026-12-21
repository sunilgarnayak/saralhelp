<?php
/**
 * Plugin Name: SaralHelp Routes Proxy
 * Description: Same-origin data for the /travel/ Find Routes planner. Road routes come from
 *              OSRM (OpenStreetMap) and rail fares from the erail train list payload; both are
 *              validated, cached, throttled and served as small JSON. No keys, no AI.
 *              Design: docs/superpowers/specs/2026-12-22-find-routes-design.md
 */
if (!defined('ABSPATH')) exit;

add_action('rest_api_init', function () {
  register_rest_route('saralhelp/v1', '/routes/road', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_routes_road',
  ));
  register_rest_route('saralhelp/v1', '/routes/fare', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_routes_fare',
  ));
  register_rest_route('saralhelp/v1', '/routes/place', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_routes_place',
  ));
  register_rest_route('saralhelp/v1', '/routes/reverse', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_routes_reverse',
  ));
});

function sh_routes_client() {
  /* own identity everywhere: erail.in (robots.txt allows these paths), OSRM, Photon, Overpass
     all accept an identified client, and OSM's services ask for one */
  return 'SaralHelpBot/1.0 (+https://saralhelp.com/about)';
}

function sh_routes_today() {
  return function_exists('wp_date') ? wp_date('Y-m-d') : gmdate('Y-m-d');
}

/* per-IP throttle per bucket (road 30/min, fare 20/min): polite to public upstreams */
function sh_routes_throttled($bucket, $limit) {
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
  $key = 'shr_rl_' . $bucket . '_' . md5($ip);
  $n = (int) get_transient($key);
  if ($n >= $limit) return true;
  set_transient($key, $n + 1, MINUTE_IN_SECONDS);
  return false;
}

function sh_routes_headers($response, $maxAge = 300) {
  $response->header('Cache-Control', 'public, max-age=' . (int) $maxAge);
  return $response;
}

/* ---------- GET /saralhelp/v1/routes/road?fl=&fo=&tl=&to= ---------- */
function sh_routes_road($request) {
  if (sh_routes_throttled('road', 30)) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'busy'), 429));
  }
  $vals = array();
  foreach (array('fl' => 90, 'fo' => 180, 'tl' => 90, 'to' => 180) as $k => $max) {
    $v = trim((string) $request->get_param($k));
    if ($v === '' || !is_numeric($v)) {
      return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'bad-coords'), 400));
    }
    $f = (float) $v;
    if (!is_finite($f) || abs($f) > $max) {
      return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'bad-coords'), 400));
    }
    $vals[$k] = $f;
  }
  /* dataset is India-only; keep the proxy inside that box */
  if ($vals['fl'] < 6 || $vals['fl'] > 38 || $vals['tl'] < 6 || $vals['tl'] > 38
      || $vals['fo'] < 68 || $vals['fo'] > 98 || $vals['to'] < 68 || $vals['to'] > 98) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'outside-india'), 400));
  }
  if (abs($vals['fl'] - $vals['tl']) < 0.0005 && abs($vals['fo'] - $vals['to']) < 0.0005) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'same-place'), 400));
  }

  $pair = sprintf('%.3f,%.3f;%.3f,%.3f', $vals['fl'], $vals['fo'], $vals['tl'], $vals['to']);
  $ck = 'shr_road_steps_' . md5($pair);
  $hit = get_transient($ck);
  if ($hit) return sh_routes_headers(new WP_REST_Response($hit, 200));

  $url = 'https://router.project-osrm.org/route/v1/driving/'
    . sprintf('%.5F,%.5F;%.5F,%.5F', $vals['fo'], $vals['fl'], $vals['to'], $vals['tl'])
    . '?overview=full&geometries=geojson&steps=true&alternatives=false';
  $res = wp_remote_get($url, array(
    'timeout' => 14,
    'user-agent' => sh_routes_client(),
    'headers' => array('Accept' => 'application/json'),
  ));
  if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
    $fail = array('ok' => false, 'error' => 'source-failed');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }
  $data = json_decode(wp_remote_retrieve_body($res), true);
  $route = isset($data['code'], $data['routes'][0]) && $data['code'] === 'Ok' ? $data['routes'][0] : null;
  if (!$route || !isset($route['distance'], $route['duration'], $route['geometry']['coordinates'])
      || !is_array($route['geometry']['coordinates']) || count($route['geometry']['coordinates']) < 2) {
    $fail = array('ok' => false, 'error' => 'no-route');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }

  $raw = $route['geometry']['coordinates'];
  $n = count($raw);
  $step = $n > 400 ? (int) ceil($n / 398) : 1;
  $pts = array();
  for ($i = 0; $i < $n; $i += $step) {
    $c = $raw[$i];
    if (is_array($c) && isset($c[0], $c[1])) $pts[] = array(round((float) $c[1], 5), round((float) $c[0], 5));
  }
  $last = $raw[$n - 1];
  $end = array(round((float) $last[1], 5), round((float) $last[0], 5));
  if (!$pts || end($pts) !== $end) $pts[] = $end;

  $steps = array();
  $stepsTruncated = false;
  $leg = isset($route['legs'][0]) && is_array($route['legs'][0]) ? $route['legs'][0] : array();
  $legSteps = isset($leg['steps']) && is_array($leg['steps']) ? $leg['steps'] : array();
  foreach ($legSteps as $s) {
    if (!is_array($s) || !isset($s['maneuver']) || !is_array($s['maneuver'])) continue;
    $m = $s['maneuver'];
    $steps[] = array(
      'name' => isset($s['name']) && is_string($s['name']) ? trim($s['name']) : '',
      'type' => isset($m['type']) && is_string($m['type']) ? trim($m['type']) : '',
      'modifier' => isset($m['modifier']) && is_string($m['modifier']) ? trim($m['modifier']) : '',
      'exit' => isset($m['exit']) && is_numeric($m['exit']) ? (int) $m['exit'] : null,
      'distance' => isset($s['distance']) && is_numeric($s['distance']) ? round((float) $s['distance'], 0) : null,
      'duration' => isset($s['duration']) && is_numeric($s['duration']) ? round((float) $s['duration'], 0) : null,
    );
    if (count($steps) >= 120) { $stepsTruncated = true; break; }
  }

  $out = array(
    'ok' => true,
    'km' => round(((float) $route['distance']) / 1000, 1),
    'minutes' => max(1, (int) round(((float) $route['duration']) / 60)),
    'geometry' => $pts,
    'steps' => $steps,
    'stepsTruncated' => $stepsTruncated,
    'source' => array(
      'name' => 'OSRM driving route & directions (OpenStreetMap data)',
      'url' => 'https://project-osrm.org/',
      'checked' => sh_routes_today(),
    ),
  );
  set_transient($ck, $out, 12 * HOUR_IN_SECONDS);
  return sh_routes_headers(new WP_REST_Response($out, 200), 3600);
}

/* ---------- GET /saralhelp/v1/routes/place?q=&lat=&lon= ---------- */
function sh_routes_place($request) {
  if (sh_routes_throttled('place', 30)) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'busy'), 429));
  }
  $q = trim((string) $request->get_param('q'));
  if ($q === '' || strlen($q) > 80) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => true, 'places' => array(), 'source' => null), 200));
  }
  $lat = trim((string) $request->get_param('lat'));
  $lon = trim((string) $request->get_param('lon'));
  $center = array(22.0, 79.0);
  if (is_numeric($lat) && is_numeric($lon)) {
    $la = (float) $lat; $lo = (float) $lon;
    if (is_finite($la) && is_finite($lo) && $la >= 6 && $la <= 38 && $lo >= 68 && $lo <= 98) $center = array($la, $lo);
  }

  $ck = 'shr_place_' . md5(strtolower($q) . '|' . $center[0] . '|' . $center[1]);
  $hit = get_transient($ck);
  if ($hit) return sh_routes_headers(new WP_REST_Response($hit, 200));

  $url = 'https://photon.komoot.io/api/?q=' . rawurlencode($q)
    . '&lang=en&limit=8&bbox=68,6,98,38&lat=' . rawurlencode($center[0]) . '&lon=' . rawurlencode($center[1]);
  $res = wp_remote_get($url, array(
    'timeout' => 10,
    'user-agent' => sh_routes_client(),
    'headers' => array('Accept' => 'application/json'),
  ));
  if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
    $fail = array('ok' => false, 'error' => 'source-failed', 'places' => array());
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }
  $body = json_decode(wp_remote_retrieve_body($res), true);
  $features = isset($body['features']) && is_array($body['features']) ? $body['features'] : array();
  $places = array();
  foreach ($features as $f) {
    if (!is_array($f) || !isset($f['geometry']['coordinates']) || !is_array($f['geometry']['coordinates'])) continue;
    $c = $f['geometry']['coordinates'];
    if (count($c) < 2 || !is_numeric($c[0]) || !is_numeric($c[1])) continue;
    $lon = (float) $c[0]; $lat = (float) $c[1];
    if ($lat < 6 || $lat > 38 || $lon < 68 || $lon > 98) continue;
    $p = isset($f['properties']) && is_array($f['properties']) ? $f['properties'] : array();
    $name = isset($p['name']) ? trim((string) $p['name']) : '';
    $street = isset($p['street']) ? trim((string) $p['street']) : '';
    $city = isset($p['city']) ? trim((string) $p['city']) : '';
    $state = isset($p['state']) ? trim((string) $p['state']) : '';
    $key = isset($p['osm_key']) ? trim((string) $p['osm_key']) : '';
    $label = $name !== '' ? $name : $street;
    if ($label === '') continue;
    if ($street !== '' && $city !== '' && $label !== $city && $label !== $street) $label .= ', ' . $city;
    $detailParts = array();
    if ($city !== '' && $city !== $name) $detailParts[] = $city;
    if ($state !== '') $detailParts[] = $state;
    $kind = 'Place';
    if ($key === 'place') $kind = 'Place';
    elseif ($key === 'highway') $kind = 'Road';
    elseif ($key === 'building') $kind = 'Address';
    elseif ($key === 'aeroway') $kind = 'Airport';
    elseif ($key === 'railway') $kind = 'Station';
    elseif ($key === 'amenity') $kind = 'POI';
    $places[] = array(
      'id' => 'photon:' . (isset($p['osm_id']) ? $p['osm_id'] : md5(json_encode($f))),
      'kind' => $kind,
      'label' => $label,
      'detail' => implode(' · ', $detailParts),
      'region' => $state !== '' ? $state : $city,
      'lat' => round($lat, 5),
      'lon' => round($lon, 5),
      'photon' => true,
    );
    if (count($places) >= 8) break;
  }

  $out = array(
    'ok' => true,
    'places' => $places,
    'source' => array(
      'name' => 'Photon address & place search (OpenStreetMap data)',
      'url' => 'https://photon.komoot.io/',
      'checked' => sh_routes_today(),
    ),
  );
  set_transient($ck, $out, 12 * HOUR_IN_SECONDS);
  return sh_routes_headers(new WP_REST_Response($out, 200), 3600);
}

/* ---------- GET /saralhelp/v1/routes/reverse?lat=&lon= ---------- */
function sh_routes_reverse($request) {
  if (sh_routes_throttled('reverse', 20)) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'busy'), 429));
  }
  $lat = trim((string) $request->get_param('lat'));
  $lon = trim((string) $request->get_param('lon'));
  if (!is_numeric($lat) || !is_numeric($lon)) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'bad-coords'), 400));
  }
  $la = (float) $lat; $lo = (float) $lon;
  if (!is_finite($la) || !is_finite($lo) || $la < 6 || $la > 38 || $lo < 68 || $lo > 98) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'outside-india'), 400));
  }

  $ck = 'shr_reverse_' . md5(round($la, 4) . '|' . round($lo, 4));
  $hit = get_transient($ck);
  if ($hit) return sh_routes_headers(new WP_REST_Response($hit, 200));

  $url = 'https://photon.komoot.io/reverse?lat=' . rawurlencode($la) . '&lon=' . rawurlencode($lo) . '&lang=en&limit=1';
  $res = wp_remote_get($url, array(
    'timeout' => 10,
    'user-agent' => sh_routes_client(),
    'headers' => array('Accept' => 'application/json'),
  ));
  if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
    $fail = array('ok' => false, 'error' => 'source-failed');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }
  $body = json_decode(wp_remote_retrieve_body($res), true);
  $f = isset($body['features'][0]) && is_array($body['features'][0]) ? $body['features'][0] : null;
  if (!$f || !isset($f['geometry']['coordinates'][0], $f['geometry']['coordinates'][1])) {
    $fail = array('ok' => false, 'error' => 'no-place');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }
  $p = isset($f['properties']) && is_array($f['properties']) ? $f['properties'] : array();
  $name = isset($p['name']) ? trim((string) $p['name']) : '';
  $street = isset($p['street']) ? trim((string) $p['street']) : '';
  $city = isset($p['city']) ? trim((string) $p['city']) : '';
  $state = isset($p['state']) ? trim((string) $p['state']) : '';
  $label = $name !== '' ? $name : $street;
  if ($label === '') $label = $city !== '' ? $city : 'My location';
  if ($street !== '' && $city !== '' && $label !== $city && $label !== $street) $label .= ', ' . $city;
  $detailParts = array();
  if ($city !== '' && $city !== $name) $detailParts[] = $city;
  if ($state !== '') $detailParts[] = $state;
  $key = isset($p['osm_key']) ? trim((string) $p['osm_key']) : '';
  $kind = 'Address';
  if ($key === 'place') $kind = 'Place';
  elseif ($key === 'highway') $kind = 'Road';
  elseif ($key === 'building') $kind = 'Address';
  elseif ($key === 'aeroway') $kind = 'Airport';
  elseif ($key === 'railway') $kind = 'Station';
  elseif ($key === 'amenity') $kind = 'POI';

  $out = array(
    'ok' => true,
    'place' => array(
      'id' => 'photon:' . (isset($p['osm_id']) ? $p['osm_id'] : md5(json_encode($f))),
      'kind' => $kind,
      'label' => $label,
      'detail' => implode(' · ', $detailParts),
      'region' => $state !== '' ? $state : $city,
      'lat' => round((float) $f['geometry']['coordinates'][1], 5),
      'lon' => round((float) $f['geometry']['coordinates'][0], 5),
      'photon' => true,
    ),
    'source' => array(
      'name' => 'Photon reverse geocoding (OpenStreetMap data)',
      'url' => 'https://photon.komoot.io/',
      'checked' => sh_routes_today(),
    ),
  );
  set_transient($ck, $out, 6 * HOUR_IN_SECONDS);
  return sh_routes_headers(new WP_REST_Response($out, 200), 1800);
}

/* ---------- GET /saralhelp/v1/routes/fare?from=&to= ---------- */
function sh_routes_fare($request) {
  if (sh_routes_throttled('fare', 20)) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'busy'), 429));
  }
  $from = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $request->get_param('from')));
  $to = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $request->get_param('to')));
  if (strlen($from) < 2 || strlen($from) > 6 || strlen($to) < 2 || strlen($to) > 6 || $from === $to) {
    return sh_routes_headers(new WP_REST_Response(array('ok' => false, 'error' => 'bad-codes'), 400));
  }
  $ck = 'shr_fare_' . $from . '_' . $to;
  $hit = get_transient($ck);
  if ($hit) return sh_routes_headers(new WP_REST_Response($hit, 200));

  $res = wp_remote_get(
    'https://erail.in/rail/getTrains.aspx?Station_From=' . rawurlencode($from) . '&Station_To=' . rawurlencode($to) . '&TrainType=ALL&RailwayDir=',
    array(
      'timeout' => 14,
      'user-agent' => sh_routes_client(),
      'headers' => array('Accept' => '*/*'),
    )
  );
  if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) {
    $fail = array('ok' => false, 'error' => 'source-failed');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }
  $body = trim(wp_remote_retrieve_body($res));
  if ($body === '' || strpos($body, '~') === false) {
    $fail = array('ok' => false, 'error' => 'source-failed');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }

  $classes = array('', '1A', '2A', '3A', 'CC', 'FC', 'SL', '2S', '3E', 'GN', 'EA', 'EC', 'EV', 'VC', 'VS');
  $labels = array(
    '1A' => 'AC First Class', '2A' => 'AC 2-Tier', '3A' => 'AC 3-Tier', 'CC' => 'AC Chair Car',
    'FC' => 'First Class', 'SL' => 'Sleeper', '2S' => 'Second Sitting', '3E' => 'AC 3-Tier Economy',
    'GN' => 'General', 'EC' => 'Executive Chair Car', 'EA' => 'Anubhuti', 'EV' => 'Vistadome',
    'VC' => 'Vistadome Chair', 'VS' => 'Vistadome Sleeper',
  );
  $trains = array();
  $anyRow = false;
  foreach (explode('^', $body) as $row) {
    $t = explode('~', $row);
    if (count($t) < 42) continue;
    $no = trim($t[0]);
    if (!preg_match('/^\d{4,5}$/', $no)) continue;
    $anyRow = true;
    $mask = isset($t[21]) ? trim($t[21]) : '';
    $segs = isset($t[41]) ? explode(':', $t[41]) : array();
    $list = array();
    foreach ($classes as $ci => $code) {
      if ($ci === 0 || !isset($mask[$ci - 1]) || $mask[$ci - 1] !== '1') continue;
      if (!isset($segs[$ci + 1])) continue;
      $g = explode(',', $segs[$ci + 1]);
      $fare = isset($g[0]) ? (int) $g[0] : 0;
      if ($fare <= 0) continue;
      $list[] = array('code' => $code, 'label' => isset($labels[$code]) ? $labels[$code] : $code, 'fare' => $fare);
    }
    if (!$list) continue;
    usort($list, function ($a, $b) { return $a['fare'] - $b['fare']; });
    $trains[] = array(
      'n' => $no,
      'name' => trim((string) $t[1]),
      'classes' => $list,
      'minFare' => $list[0]['fare'],
      'minClass' => $list[0]['code'],
      'minLabel' => $list[0]['label'],
    );
  }
  if (!$anyRow) {
    $fail = array('ok' => false, 'error' => 'source-failed');
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_routes_headers(new WP_REST_Response($fail, 200), 60);
  }

  $out = array(
    'ok' => true,
    'from' => $from,
    'to' => $to,
    'trains' => $trains,
    'source' => array(
      'name' => 'Indian Railways timetable data via erail.in',
      'url' => 'https://erail.in/',
      'checked' => sh_routes_today(),
    ),
  );
  set_transient($ck, $out, DAY_IN_SECONDS);
  return sh_routes_headers(new WP_REST_Response($out, 200), 3600);
}
