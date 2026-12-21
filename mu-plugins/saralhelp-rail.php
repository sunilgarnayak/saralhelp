<?php
/**
 * Plugin Name: SaralHelp Rail Proxy
 * Description: Same-origin rail data for the /travel/ Train dashboard. Trains-between-stations + live
 *              status are fetched server-side from erail.in (Indian Railways enquiry data), parsed,
 *              cached and served as JSON. PNR has no free server source - the frontend keeps the
 *              popup deep-link for it. Zero AI, zero external keys. Cache-first + per-IP throttle:
 *              polite to the upstream (unofficial source).
 *              Owner plan D-077/D-079/D-080/D-098. Cache: between 2h (includes the per-class
 *              seat-availability matrix; availability is a snapshot the frontend labels), live 60s.
 */
if (!defined('ABSPATH')) exit;

add_action('rest_api_init', function () {
  register_rest_route('saralhelp/v1', '/rail/between', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_rail_between', 'args' => array(
      'from' => array('required' => true), 'to' => array('required' => true),
    ),
  ));
  register_rest_route('saralhelp/v1', '/rail/live', array(
    'methods' => 'GET', 'permission_callback' => '__return_true',
    'callback' => 'sh_rail_live', 'args' => array(
      'train' => array('required' => true),
    ),
  ));
});

function sh_rail_client() {
  return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
}

/* erail wants a homepage cookie + referer; cache the cookie jar for 2h. */
function sh_rail_cookies() {
  $jar = get_transient('shrail_jar');
  if ($jar) return $jar;
  $res = wp_remote_get('https://erail.in/', array(
    'timeout' => 12, 'user-agent' => sh_rail_client(),
    'headers' => array('Accept' => 'text/html'),
  ));
  if (is_wp_error($res) || empty($res['cookies'])) return null;
  $jar = array();
  foreach ((array) $res['cookies'] as $c) {
    $jar[] = array('name' => $c->name, 'value' => $c->value);
  }
  set_transient('shrail_jar', $jar, 2 * HOUR_IN_SECONDS);
  return $jar;
}

function sh_rail_get($url, $referer) {
  $cookies = sh_rail_cookies();
  $args = array(
    'timeout' => 14, 'user-agent' => sh_rail_client(),
    'headers' => array('Referer' => $referer, 'Accept' => '*/*', 'X-Requested-With' => 'XMLHttpRequest'),
  );
  if ($cookies) $args['cookies'] = $cookies;
  return wp_remote_get($url, $args);
}

/* light per-IP throttle: 30/min, polite for an unofficial source */
function sh_rail_throttled() {
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
  $key = 'shrail_rl_' . md5($ip);
  $n = (int) get_transient($key);
  if ($n >= 30) return true;
  set_transient($key, $n + 1, MINUTE_IN_SECONDS);
  return false;
}

function sh_rail_headers($response) {
  $response->header('Cache-Control', 'public, max-age=300');
  return $response;
}

function sh_rail_days_label($mask) {
  $mask = preg_replace('/[^01]/', '', (string) $mask);
  if ($mask === '1111111') return 'Runs daily';
  return '';
}

function sh_rail_between($request) {
  if (sh_rail_throttled()) {
    $r = array('ok' => false, 'error' => 'busy');
    return sh_rail_headers(new WP_REST_Response($r, 429));
  }
  $from = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $request->get_param('from')));
  $to = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $request->get_param('to')));
  if (strlen($from) < 2 || strlen($from) > 6 || strlen($to) < 2 || strlen($to) > 6) {
    return sh_rail_headers(new WP_REST_Response(array('ok' => false, 'error' => 'bad-codes'), 400));
  }
  $ck = 'shrail_bw_' . $from . '_' . $to;
  $hit = get_transient($ck);
  if ($hit) return sh_rail_headers(new WP_REST_Response($hit, 200));

  $res = sh_rail_get(
    'https://erail.in/rail/getTrains.aspx?Station_From=' . rawurlencode($from) . '&Station_To=' . rawurlencode($to) . '&TrainType=ALL&RailwayDir=',
    'https://erail.in/'
  );
  if (is_wp_error($res) || empty($res['body'])) {
    return sh_rail_headers(new WP_REST_Response(array('ok' => false, 'error' => 'source-failed'), 200));
  }
  $body = trim($res['body']);
  $rows = explode('^', $body);
  $trains = array();
  $fromName = '';
  $toName = '';
  $anchor = '';
  foreach ($rows as $row) {
    $t = explode('~', $row);
    if (count($t) < 14 || !ctype_digit(substr($t[0], 0, 1))) {
      // meta row: ~BBS~Bhubaneswar~NDLS~New Delhi~~2026-12-21-9-1-14~~~
      if (count($t) > 4 && $fromName === '') {
        $fromName = $t[2]; $toName = $t[4];
        if (isset($t[6]) && preg_match('/^\d{4}-\d{2}-\d{2}/', $t[6], $am)) $anchor = $am[0];
      }
      continue;
    }
    $avl = array();
    foreach ($t as $f) {
      if (strlen($f) > 6 && $f[0] !== '|' && strpos($f, '|') !== false && preg_match('/^[A-Z0-9]{1,3}:/', $f)) {
        // per-class availability matrix: 2A:32:16:8:8:::16::::|3A:...|  (11 day slots from the anchor date)
        foreach (explode('|', trim($f, '|')) as $seg) {
          $kv = explode(':', $seg);
          if (count($kv) > 1 && preg_match('/^[A-Z0-9]{1,3}$/', $kv[0])) $avl[$kv[0]] = array_slice($kv, 1, 11);
        }
      }
    }
    $trains[] = array(
      'n' => $t[0], 'name' => $t[1],
      'from' => $t[2], 'fromCode' => $t[3], 'to' => $t[4], 'toCode' => $t[5],
      'dep' => $t[10], 'arr' => $t[11], 'dur' => $t[12], 'days' => $t[13],
      'avl' => $avl,
    );
  }
  if (!$trains) {
    $out = array('ok' => false, 'error' => 'no-trains', 'fromCode' => $from, 'toCode' => $to);
    set_transient($ck, $out, 10 * MINUTE_IN_SECONDS);
    return sh_rail_headers(new WP_REST_Response($out, 200));
  }
  $out = array(
    'ok' => true, 'from' => array('code' => $from, 'name' => $fromName),
    'to' => array('code' => $to, 'name' => $toName),
    'count' => count($trains), 'trains' => $trains, 'anchor' => $anchor,
    'source' => 'erail.in / Indian Railways',
  );
  set_transient($ck, $out, 2 * HOUR_IN_SECONDS);
  return sh_rail_headers(new WP_REST_Response($out, 200));
}

function sh_rail_live($request) {
  if (sh_rail_throttled()) {
    return sh_rail_headers(new WP_REST_Response(array('ok' => false, 'error' => 'busy'), 429));
  }
  $train = preg_replace('/[^0-9]/', '', $request->get_param('train'));
  if (strlen($train) < 4 || strlen($train) > 5) {
    return sh_rail_headers(new WP_REST_Response(array('ok' => false, 'error' => 'bad-train'), 400));
  }
  while (strlen($train) < 5) $train = '0' . $train;
  $ck = 'shrail_lv_' . $train;
  $hit = get_transient($ck);
  if ($hit) return sh_rail_headers(new WP_REST_Response($hit, 200));

  $res = sh_rail_get('https://erail.in/train-running-status/' . $train . '/', 'https://erail.in/');
  if (is_wp_error($res) || empty($res['body'])) {
    return sh_rail_headers(new WP_REST_Response(array('ok' => false, 'error' => 'source-failed'), 200));
  }
  $html = $res['body'];
  $pick = function ($re) use ($html) {
    return preg_match($re, $html, $m) ? trim(preg_replace('/\s+/', ' ', $m[1])) : '';
  };
  $no = $pick("~class='ts-no'>([^<]+)<~");
  $name = $pick("~class='ts-name'>([^<]+)<~");
  $type = $pick("~class='ts-type'>([^<]+)<~");
  $state = array('kind' => '', 'text' => '');
  if (preg_match("~class='ls-st ls-st-(\w+)'>\s*([^<]+?)\s*<~", $html, $sm)) {
    $state = array('kind' => $sm[1], 'text' => trim($sm[2]));
  }
  $updated = $pick("~class='ls-upd'>([^<]+)<~");
  $pos = $pick("~class='ls-pos'>([^<]+)<~");
  preg_match("~class='ls-next'><span>[^<]*</span><b>([^<]+)</b><em>([^<]+)</em>~", $html, $nx);
  preg_match("~class='ls-next ls-pass'><span>[^<]*</span><b>([^<]+)</b>~", $html, $ps);
  /* ordered route: <li class='ls-stop ...'> items — arrival (ls-time b), departure (ls-time span),
     name (ls-info b), delay + PF (ls-meta). Pass li items (grouped minor halts) are skipped. */
  $route = array();
  $routePos = strpos($html, "class='ls-route'");
  if ($routePos !== false) {
    $parts = preg_split("~(<li class='ls-stop[^']*'>)~", substr($html, $routePos), -1, PREG_SPLIT_DELIM_CAPTURE);
    $n = count($parts);
    for ($i = 1; $i < $n; $i += 2) {
      $cls = $parts[$i];
      $block = isset($parts[$i + 1]) ? $parts[$i + 1] : '';
      $nm = preg_match("~class='ls-info'><b>([^<]+)</b>~", $block, $m1) ? trim($m1[1]) : '';
      $lt = preg_match("~class='ls-time'>(.*?)</div>~s", $block, $mt) ? $mt[1] : '';
      $arr = preg_match("~<b[^>]*>([^<]*)</b>~", $lt, $m2) ? trim($m2[1]) : '';
      $dep = preg_match("~<span[^>]*>([^<]*)</span>~", $lt, $m3) ? trim($m3[1]) : '';
      $dl = preg_match("~class='ls-dl'>([^<]+)<~", $block, $m4) ? trim($m4[1]) : '';
      $pf = preg_match("~class='ls-chip'>([^<]+)<~", $block, $m5) ? trim($m5[1]) : '';
      if ($nm === '' || ($arr === '' && $dep === '' && $dl === '' && $pf === '')) continue;
      if (strpos($nm, 'Departed from') !== false) continue;
      $route[] = array(
        'name' => $nm, 'arr' => $arr, 'dep' => $dep, 'delay' => $dl, 'pf' => $pf,
        'done' => strpos($cls, 'ls-done') !== false,
        'target' => strpos($cls, 'ls-target') !== false,
      );
    }
  }
  $departed = array('station' => '', 'time' => '');
  if (preg_match("~Departed from (.+?) at [^ ]+ (\d{2}:\d{2})~", $pos, $dm)) {
    $departed = array('station' => $dm[1], 'time' => $dm[2]);
  }
  $doneCount = 0;
  foreach ($route as $r) { if ($r['done']) $doneCount++; }
  if (!$pos && !$name) {
    return sh_rail_headers(new WP_REST_Response(array('ok' => false, 'error' => 'parse-failed'), 200));
  }
  $out = array(
    'ok' => true, 'train' => $no ? $no : $train, 'name' => $name, 'type' => $type,
    'state' => ($state['kind'] !== '') ? $state : null,
    'updated' => $updated, 'position' => $pos,
    'next' => array('name' => isset($nx[1]) ? $nx[1] : '', 'km' => isset($nx[2]) ? $nx[2] : ''),
    'passing' => isset($ps[1]) ? $ps[1] : '',
    'route' => $route,
    'departed' => $departed,
    'progress' => array('done' => $doneCount, 'total' => count($route)),
    'source' => 'erail.in / Indian Railways',
  );
  set_transient($ck, $out, 60);
  return sh_rail_headers(new WP_REST_Response($out, 200));
}
