<?php
/**
 * Plugin Name: SaralHelp Flights Board
 * Description: Same-origin flight data for /travel/. /flights reads the public Google Flights result
 *              page for one route + date and returns the board. /flights/lookup is the 3-tier chain the
 *              Find Routes planner uses: Google Flights (live) -> Travelpayouts Data API (indicative) ->
 *              a great-circle duration estimate. SaralHelp quotes what a source states and never invents
 *              a flight. The Travelpayouts token stays on the server: constant or env var, never in JS.
 */
if (!defined('ABSPATH')) exit;

add_action('rest_api_init', function () {
  register_rest_route('saralhelp/v1', '/flights', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_flights_board',
  ));
  register_rest_route('saralhelp/v1', '/flights/lookup', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_flights_lookup',
  ));
});

function sh_flights_client() {
  return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
}

function sh_flights_today() {
  return function_exists('wp_date') ? wp_date('Y-m-d') : gmdate('Y-m-d');
}

function sh_flights_now() {
  return function_exists('wp_date') ? wp_date('H:i') : gmdate('H:i');
}

/* per-IP throttle for uncached lookups only (cache hits are free) */
function sh_flights_throttled() {
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
  $key = 'shfl_rl_' . md5($ip);
  $n = (int) get_transient($key);
  if ($n >= 20) return true;
  set_transient($key, $n + 1, HOUR_IN_SECONDS);
  return false;
}

function sh_flights_out($data, $status = 200, $maxAge = 300) {
  $r = new WP_REST_Response($data, $status);
  $r->header('Cache-Control', 'public, max-age=' . (int) $maxAge);
  return $r;
}

/* server-side secrets: a wp-config constant first, then an environment variable */
function sh_flights_env($name) {
  if (defined($name)) {
    $v = constant($name);
    if (is_string($v) && $v !== '') return $v;
  }
  $v = getenv($name);
  return $v === false ? '' : (string) $v;
}

function sh_flights_date_ok($date) {
  $today = sh_flights_today();
  $max = gmdate('Y-m-d', strtotime($today . ' +330 days'));
  return (bool) preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) && $date >= $today && $date <= $max;
}

/* "4:10 AM" -> minutes after midnight */
function sh_flights_minutes($t) {
  if (!preg_match('/^(\d{1,2}):(\d{2})\s*([AP]M)$/i', $t, $m)) return null;
  $h = ((int) $m[1]) % 12;
  if (strtoupper($m[3]) === 'PM') $h += 12;
  return $h * 60 + (int) $m[2];
}

/* one result line, as Google Flights words it for screen readers */
function sh_flights_parse_label($label) {
  /* Google writes "10:00\u{202F}PM" with a narrow no-break space, which \s does not match */
  $label = str_replace(array("\xe2\x80\xaf", "\xc2\xa0"), ' ', trim($label));
  $re = '/^(?:From (?<price>[\d,]+) Indian rupees[^.]*|Total price is unavailable)\.\s*'
      . '(?<stops>Nonstop|\d+ stops?) flight with (?<airline>.+?)\.\s*'
      . 'Leaves (?<ap1>.+?) at (?<t1>\d{1,2}:\d{2} [AP]M) on (?<d1>[A-Za-z]+, [A-Za-z]+ \d{1,2}) and '
      . 'arrives at (?<ap2>.+?) at (?<t2>\d{1,2}:\d{2} [AP]M) on (?<d2>[A-Za-z]+, [A-Za-z]+ \d{1,2})\.\s*'
      . 'Total duration (?:(?<h>\d+) hr)?\s*(?:(?<mi>\d+) min)?\./u';
  if (!preg_match($re, $label, $m)) return null;
  $dep = sh_flights_minutes($m['t1']);
  $arr = sh_flights_minutes($m['t2']);
  if ($dep === null || $arr === null) return null;
  $stops = strtolower($m['stops']) === 'nonstop' ? 0 : (int) $m['stops'];
  $dur = (int) (isset($m['h']) ? $m['h'] : 0) * 60 + (int) (isset($m['mi']) ? $m['mi'] : 0);
  $price = $m['price'] !== '' ? (int) str_replace(',', '', $m['price']) : null;
  return array(
    'airline' => trim($m['airline']),
    'stops'   => $stops,
    'dep'     => $m['t1'],
    'arr'     => $m['t2'],
    'depMin'  => $dep,
    'nextDay' => $m['d1'] !== $m['d2'],
    'durMin'  => $dur > 0 ? $dur : null,
    'price'   => $price,
  );
}

/* ---------- Tier 1: Google Flights result page ---------- */
function sh_flights_google($from, $to, $date, $timeout, $waits) {
  $url = 'https://www.google.com/travel/flights?q=' .
    rawurlencode('Flights from ' . $from . ' to ' . $to . ' on ' . $date . ' one way') .
    '&curr=INR&hl=en&gl=IN';
  $html = '';
  foreach ($waits as $wait) {
    if ($wait) sleep($wait);
    $res = wp_remote_get($url, array(
      'timeout' => $timeout,
      'httpversion' => '1.1', /* over HTTP/2 Google answers with a "Verifying..." wall instead of the board */
      'user-agent' => sh_flights_client(),
      'headers' => array('Accept' => 'text/html,application/xhtml+xml', 'Accept-Language' => 'en-IN,en;q=0.9'),
    ));
    if (!is_wp_error($res) && (int) wp_remote_retrieve_response_code($res) === 200) {
      $body = (string) wp_remote_retrieve_body($res);
      if (strpos($body, 'class="JMc5Xc"') !== false) { $html = $body; break; }
    }
  }
  if ($html === '') return array('ok' => false, 'rows' => array(), 'error' => 'source-failed');
  if (!preg_match_all('/class="JMc5Xc"[^>]*aria-label="([^"]{40,})"/u', $html, $m)) {
    return array('ok' => false, 'rows' => array(), 'error' => 'no-results');
  }

  $rows = array();
  $seen = array();
  foreach ($m[1] as $label) {
    $f = sh_flights_parse_label(html_entity_decode($label, ENT_QUOTES, 'UTF-8'));
    if (!$f) continue;
    $k = $f['airline'] . '|' . $f['dep'] . '|' . $f['arr'] . '|' . $f['stops'];
    if (isset($seen[$k])) {
      /* same departure sold at several fares: keep the cheapest */
      if ($f['price'] !== null && ($rows[$seen[$k]]['price'] === null || $f['price'] < $rows[$seen[$k]]['price'])) {
        $rows[$seen[$k]]['price'] = $f['price'];
      }
      continue;
    }
    $seen[$k] = count($rows);
    $rows[] = $f;
  }
  if (!$rows) return array('ok' => false, 'rows' => array(), 'error' => 'no-results');
  usort($rows, function ($a, $b) { return $a['depMin'] - $b['depMin']; });
  return array('ok' => true, 'rows' => $rows, 'error' => '');
}

/* Google result row -> the flight object the Find Routes UI renders */
function sh_flights_live_norm($f, $from, $to, $date) {
  return array(
    'airline'     => $f['airline'],
    'price'       => $f['price'],
    'dep'         => $f['dep'],
    'arr'         => $f['arr'],
    'depAt'       => '',
    'durationMin' => $f['durMin'],
    'stops'       => $f['stops'],
    'nextDay'     => !empty($f['nextDay']),
    'link'        => 'https://www.google.com/travel/flights?q=' .
      rawurlencode('Flights from ' . $from . ' to ' . $to . ' on ' . $date) . '&curr=INR&hl=en&gl=IN',
    'source'      => 'live',
  );
}

/* ---------- Tier 2: Travelpayouts / Aviasales Data API ---------- */
function sh_flights_tp_norm($f, $marker) {
  if (!is_array($f) || empty($f['price']) || !is_numeric($f['price'])) return null;
  $link = '';
  if (isset($f['link']) && is_string($f['link']) && $f['link'] !== '' && $f['link'][0] === '/') {
    $link = 'https://www.aviasales.com' . $f['link'];
    if ($marker !== '') $link .= (strpos($link, '?') === false ? '?' : '&') . 'marker=' . rawurlencode($marker);
  }
  $depAt = isset($f['departure_at']) && is_string($f['departure_at']) ? $f['departure_at'] : '';
  return array(
    'airline'     => isset($f['airline']) ? (string) $f['airline'] : '',
    'price'       => (int) round($f['price']),
    'dep'         => strlen($depAt) >= 16 ? substr($depAt, 11, 5) : '',
    'arr'         => '',
    'depAt'       => $depAt,
    'durationMin' => (isset($f['duration']) && is_numeric($f['duration'])) ? (int) $f['duration'] : null,
    'stops'       => isset($f['transfers']) && is_numeric($f['transfers']) ? (int) $f['transfers'] : 0,
    'link'        => $link,
    'source'      => 'indicative',
  );
}

function sh_flights_tp_fetch($from, $to, $date) {
  $token = sh_flights_env('TRAVELPAYOUTS_API_TOKEN');
  if ($token === '') return null; /* no token: fall through to the estimate, never an error */
  $url = 'https://api.travelpayouts.com/aviasales/v3/prices_for_dates?' . http_build_query(array(
    'origin'       => $from,
    'destination'  => $to,
    'departure_at' => $date,
    'one_way'      => 'true',
    'currency'     => 'inr',
    'sorting'      => 'price',
    'limit'        => '5',
    'token'        => $token,
  ), '', '&', PHP_QUERY_RFC3986);
  $res = wp_remote_get($url, array('timeout' => 8, 'headers' => array('Accept' => 'application/json')));
  if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) return null;
  $d = json_decode((string) wp_remote_retrieve_body($res), true);
  if (!is_array($d) || empty($d['success']) || empty($d['data'][0]) || !is_array($d['data'][0])) return null;
  return sh_flights_tp_norm($d['data'][0], sh_flights_env('TRAVELPAYOUTS_MARKER'));
}

/* ---------- Tier 3: great-circle duration estimate ---------- */
function sh_flights_estimate($km) {
  $km = (int) $km;
  if ($km < 1) return null;
  /* km / 750 = hours aloft, + 25 min for taxi, climb and descent */
  return array('km' => $km, 'minutes' => (int) round($km / 750 * 60) + 25);
}

/* ---------- GET /saralhelp/v1/flights?from=BLR&to=DEL&date=2026-12-23 ---------- */
function sh_flights_board($request) {
  $from = strtoupper(trim((string) $request->get_param('from')));
  $to   = strtoupper(trim((string) $request->get_param('to')));
  $date = trim((string) $request->get_param('date'));

  if (!preg_match('/^[A-Z]{3}$/', $from) || !preg_match('/^[A-Z]{3}$/', $to) || $from === $to) {
    return sh_flights_out(array('ok' => false, 'error' => 'bad-route'), 400);
  }
  if (!sh_flights_date_ok($date)) {
    return sh_flights_out(array('ok' => false, 'error' => 'bad-date'), 400);
  }

  $ck = 'shfl_board_' . md5($from . $to . $date);
  $hit = get_transient($ck);
  if ($hit) {
    $hit['cached'] = true;
    return sh_flights_out($hit, 200, 300);
  }
  if (sh_flights_throttled()) {
    return sh_flights_out(array('ok' => false, 'error' => 'busy'), 429, 60);
  }

  /* board: keep retrying an "Verifying..." wall, a visitor is waiting for the whole board */
  $g = sh_flights_google($from, $to, $date, 25, array(0, 4, 9));
  if (!$g['ok']) {
    $fail = array('ok' => false, 'error' => $g['error']);
    set_transient($ck, $fail, 2 * MINUTE_IN_SECONDS);
    return sh_flights_out($fail, 200, 60);
  }

  $out = array(
    'ok'      => true,
    'source'  => 'Google Flights',
    'from'    => $from,
    'to'      => $to,
    'date'    => $date,
    'checked' => sh_flights_now(),
    'total'   => count($g['rows']),
    'flights' => array_slice($g['rows'], 0, 40),
  );
  set_transient($ck, $out, 20 * MINUTE_IN_SECONDS);
  $out['cached'] = false;
  return sh_flights_out($out, 200, 300);
}

/* ---------- GET /saralhelp/v1/flights/lookup?from=DEL&to=BOM&date=2026-12-23&pax=2&km=1138 ----------
 * One cheapest flight for the Find Routes planner: live (Google) -> indicative (Travelpayouts) ->
 * estimate (no source at all). Cached 20 min per origin-dest-date-passengers. */
function sh_flights_lookup($request) {
  $from = strtoupper(trim((string) $request->get_param('from')));
  $to   = strtoupper(trim((string) $request->get_param('to')));
  $date = trim((string) $request->get_param('date'));
  $pax  = min(9, max(1, (int) $request->get_param('pax')));
  $km   = min(20000, max(0, (int) $request->get_param('km')));

  if (!preg_match('/^[A-Z]{3}$/', $from) || !preg_match('/^[A-Z]{3}$/', $to) || $from === $to) {
    return sh_flights_out(array('ok' => false, 'error' => 'bad-route'), 400);
  }
  if (!sh_flights_date_ok($date)) {
    return sh_flights_out(array('ok' => false, 'error' => 'bad-date'), 400);
  }

  $ck = 'shfl_lookup_' . md5($from . '-' . $to . '-' . $date . '-' . $pax);
  $hit = get_transient($ck);
  if ($hit) {
    $hit['cached'] = true;
    return sh_flights_out($hit, 200, 300);
  }

  $out = array(
    'ok'       => true,
    'from'     => $from,
    'to'       => $to,
    'date'     => $date,
    'pax'      => $pax,
    'source'   => 'estimate',
    'flight'   => null,
    'estimate' => sh_flights_estimate($km),
    'checked'  => sh_flights_now(),
  );

  /* under 400 km flying is not a sensible leg: no source is called at all */
  if ($km >= 400 && !sh_flights_throttled()) {
    $best = null;
    $g = sh_flights_google($from, $to, $date, 5, array(0)); /* tier 1 gets 5 s, no retries */
    if ($g['ok']) {
      foreach ($g['rows'] as $f) {
        if ($f['price'] !== null && ($best === null || $f['price'] < $best['price'])) $best = $f;
      }
      if ($best) $out['flight'] = sh_flights_live_norm($best, $from, $to, $date);
    }
    if ($out['flight'] === null) { /* tier 2 */
      $tp = sh_flights_tp_fetch($from, $to, $date);
      if ($tp) $out['flight'] = $tp;
    }
    if ($out['flight'] !== null) {
      $out['source'] = $out['flight']['source'];
      $out['flight']['priceTotal'] = $out['flight']['price'] !== null ? $out['flight']['price'] * $pax : null;
    }
  }

  /* a live/indicative fare is good for 20 min; an estimate-only answer is retried after 2 */
  set_transient($ck, $out, $out['flight'] ? 20 * MINUTE_IN_SECONDS : 2 * MINUTE_IN_SECONDS);
  $out['cached'] = false;
  return sh_flights_out($out, 200, 300);
}
