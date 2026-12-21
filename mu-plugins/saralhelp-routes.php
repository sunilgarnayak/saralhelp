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
});

function sh_routes_client() {
  return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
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
  $ck = 'shr_road_' . md5($pair);
  $hit = get_transient($ck);
  if ($hit) return sh_routes_headers(new WP_REST_Response($hit, 200));

  $url = 'https://router.project-osrm.org/route/v1/driving/'
    . sprintf('%.5F,%.5F;%.5F,%.5F', $vals['fo'], $vals['fl'], $vals['to'], $vals['tl'])
    . '?overview=full&geometries=geojson&steps=false&alternatives=false';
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

  $out = array(
    'ok' => true,
    'km' => round(((float) $route['distance']) / 1000, 1),
    'minutes' => max(1, (int) round(((float) $route['duration']) / 60)),
    'geometry' => $pts,
    'source' => array(
      'name' => 'OSRM driving route (OpenStreetMap data)',
      'url' => 'https://project-osrm.org/',
      'checked' => sh_routes_today(),
    ),
  );
  set_transient($ck, $out, 12 * HOUR_IN_SECONDS);
  return sh_routes_headers(new WP_REST_Response($out, 200), 3600);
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
      'headers' => array('Referer' => 'https://erail.in/', 'Accept' => '*/*', 'X-Requested-With' => 'XMLHttpRequest'),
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
