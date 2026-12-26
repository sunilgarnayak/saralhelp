<?php
/**
 * Plugin Name: SaralHelp Markets - Live MCX Commodities API
 * Description: Real MCX futures quotes and candles for /finance/ -> Markets -> Commodity.
 *   GET /wp-json/saralhelp/v1/markets/commodities/mcx/quotes
 *   GET /wp-json/saralhelp/v1/markets/commodities/mcx/chart?id=<id>&range=1D|5D|1M|3M
 *   Source: Groww's public MCX commodity pages / live-price JSON / charting service (exchange MCX
 *   feed; Groww sends no CORS header, so this plugin proxies server-side). Contract token and
 *   expiry are read from each Groww futures page (cache 6 h) so they roll automatically when a
 *   contract expires. No conversion, no synthetic prices: every value is the MCX quote/OHLC feed.
 *   Live snapshot cache 4 s, chart cache 5 s; last-good snapshots served stale on upstream failure.
 */
if (!defined('ABSPATH')) exit;

define('SHMCX_UA', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
define('SHMCX_REF', 'https://groww.in/commodities');
define('SHMCX_LAST_TTL', 21600);

function shmcx_catalog() {
    return array(
        'mcxgold'    => array('slug' => 'mcx_gold',       'name' => 'MCX Gold',       'unit' => '/ 10 g',  'prec' => 0),
        'mcxsilver'  => array('slug' => 'mcx_silver',     'name' => 'MCX Silver',     'unit' => '/ kg',    'prec' => 0),
        'crude'      => array('slug' => 'mcx_crudeoil',   'name' => 'Crude Oil',      'unit' => '/ bbl',   'prec' => 0),
        'natgas'     => array('slug' => 'mcx_naturalgas', 'name' => 'Natural Gas',    'unit' => '/ MMBtu', 'prec' => 1),
        'copper'     => array('slug' => 'mcx_copper',     'name' => 'Copper',         'unit' => '/ kg',    'prec' => 1),
        'aluminium'  => array('slug' => 'mcx_aluminium',  'name' => 'Aluminium',      'unit' => '/ kg',    'prec' => 1),
        'zinc'       => array('slug' => 'mcx_zinc',       'name' => 'Zinc',           'unit' => '/ kg',    'prec' => 2),
        'nickel'     => array('slug' => 'mcx_nickel',     'name' => 'Nickel',         'unit' => '/ kg',    'prec' => 1),
        'mcxgoldm'   => array('slug' => 'mcx_goldm',      'name' => 'Gold Mini',      'unit' => '/ 10 g',  'prec' => 0),
        'mcxsilverm' => array('slug' => 'mcx_silverm',    'name' => 'Silver Mini',    'unit' => '/ kg',    'prec' => 0),
        'mcxcrudeoilm' => array('slug' => 'mcx_crudeoilm', 'name' => 'Crude Oil Mini', 'unit' => '/ bbl',  'prec' => 0),
        'goldpetal'  => array('slug' => 'mcx_goldpetal',  'name' => 'Gold Petal',     'unit' => '/ g',     'prec' => 0),
        'goldten'    => array('slug' => 'mcx_goldten',    'name' => 'Gold Ten',       'unit' => '/ 10 g',  'prec' => 0),
        'goldguinea' => array('slug' => 'mcx_goldguinea', 'name' => 'Gold Guinea',    'unit' => '/ 8 g',   'prec' => 0),
        'silvermic'  => array('slug' => 'mcx_silvermic',  'name' => 'Silver Micro',   'unit' => '/ kg',    'prec' => 0),
        'natgasmini' => array('slug' => 'mcx_natgasmini', 'name' => 'Natural Gas Mini', 'unit' => '/ MMBtu', 'prec' => 1),
        'zincmini'   => array('slug' => 'mcx_zincmini',   'name' => 'Zinc Mini',      'unit' => '/ kg',    'prec' => 2),
        'elecdmbl'   => array('slug' => 'mcx_elecdmbl',   'name' => 'Electricity',    'unit' => '/ MWh',   'prec' => 2),
    );
}

/** Chart paths on Groww's commodity_fo charting service (real MCX candles; only ranges the feed serves). */
function shmcx_ranges() {
    return array(
        '1D' => 'daily?intervalInMinutes=5&minimal=false',
        '5D' => 'weekly?intervalInMinutes=30&minimal=false',
        '1M' => 'monthly/v2?minimal=false&months=1',
        '3M' => 'monthly/v2?minimal=false&months=3',
    );
}

add_action('rest_api_init', function () {
    register_rest_route('saralhelp/v1', '/markets/commodities/mcx/quotes', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmcx_rest_quotes',
    ));
    register_rest_route('saralhelp/v1', '/markets/commodities/mcx/chart', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmcx_rest_chart',
    ));
});

function shmcx_json($data, $status = 200, $maxAge = 4) {
    $r = new WP_REST_Response($data, $status);
    $r->header('Cache-Control', $maxAge > 0 ? 'public, max-age=' . (int) $maxAge . ', stale-while-revalidate=30' : 'no-cache');
    return $r;
}

/** Parallel GET via cURL multi; returns key => ['code'=>int,'body'=>string]. */
function shmcx_multi_get($urls, $accept = 'application/json', $timeout = 12) {
    $out = array();
    if (!function_exists('curl_multi_init')) {
        foreach ($urls as $k => $u) {
            $body = @file_get_contents($u);
            $out[$k] = array('code' => $body !== false ? 200 : 0, 'body' => $body !== false ? (string) $body : '');
        }
        return $out;
    }
    $mh = curl_multi_init();
    $handles = array();
    foreach ($urls as $k => $url) {
        $ch = curl_init($url);
        curl_setopt_array($ch, array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_ENCODING => '',
            CURLOPT_USERAGENT => SHMCX_UA,
            CURLOPT_HTTPHEADER => array('Accept: ' . $accept, 'Accept-Language: en-IN,en;q=0.9', 'Referer: ' . SHMCX_REF),
        ));
        curl_multi_add_handle($mh, $ch);
        $handles[$k] = $ch;
    }
    $running = null;
    do {
        $st = curl_multi_exec($mh, $running);
        if ($running) curl_multi_select($mh, 1.0);
    } while ($running && $st === CURLM_OK);
    foreach ($handles as $k => $ch) {
        $body = curl_multi_getcontent($ch);
        $out[$k] = array('code' => (int) curl_getinfo($ch, CURLINFO_HTTP_CODE), 'body' => is_string($body) ? $body : '');
        curl_multi_remove_handle($mh, $ch);
        curl_close($ch);
    }
    curl_multi_close($mh);
    return $out;
}

/** Parse token + contract metadata from a Groww futures page. */
function shmcx_parse_contract($html, $name) {
    if (!is_string($html) || $html === '') return null;
    if (!preg_match('/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s', $html, $m)) return null;
    $j = json_decode($m[1], true);
    if (!is_array($j)) return null;
    $cd = isset($j['props']['pageProps']['staticData']['contractDetails']) ? $j['props']['pageProps']['staticData']['contractDetails'] : null;
    if (!is_array($cd) || empty($cd['token'])) return null;
    return array(
        'token' => (string) $cd['token'],
        'contract_id' => isset($cd['contractId']) ? (string) $cd['contractId'] : '',
        'name' => isset($cd['displayName']) ? (string) $cd['displayName'] : $name,
        'expiry' => isset($cd['expiryDate']) ? (string) $cd['expiryDate'] : '',
        'lot' => isset($cd['lotSize']) ? (float) $cd['lotSize'] : null,
        'fetched' => time(),
    );
}

/** Resolve contracts for the requested ids (transient 6 h, parallel page fetch for misses). */
function shmcx_get_contracts($ids, $force = array()) {
    $cat = shmcx_catalog();
    $out = array();
    $missing = array();
    foreach ($ids as $id) {
        if (!isset($cat[$id])) continue;
        $hit = in_array($id, $force, true) ? null : get_transient('shmcx_contract_' . $id);
        if (is_array($hit) && !empty($hit['token'])) { $out[$id] = $hit; continue; }
        $missing[] = $id;
    }
    if ($missing) {
        $urls = array();
        foreach ($missing as $id) $urls[$id] = 'https://groww.in/commodities/futures/' . $cat[$id]['slug'];
        $res = shmcx_multi_get($urls, 'text/html,application/xhtml+xml', 15);
        foreach ($missing as $id) {
            $c = isset($res[$id]) && $res[$id]['code'] === 200 ? shmcx_parse_contract($res[$id]['body'], $cat[$id]['name']) : null;
            if ($c) {
                set_transient('shmcx_contract_' . $id, $c, 6 * 3600);
                set_transient('shmcx_contract_last_' . $id, $c, 30 * 86400);
                $out[$id] = $c;
            } else {
                $last = get_transient('shmcx_contract_last_' . $id);
                if (is_array($last) && !empty($last['token'])) $out[$id] = $last;
            }
        }
    }
    return $out;
}

function shmcx_quote_url($token) {
    return 'https://groww.in/v1/api/commodity_fo/v1/tr_live_prices/exchange/MCX/segment/COMMODITY/' . rawurlencode($token) . '/latest';
}

function shmcx_norm_quote($id, $cat, $contract, $body) {
    $lp = json_decode($body, true);
    if (!is_array($lp) || !isset($lp['ltp']) || !is_numeric($lp['ltp']) || (float) $lp['ltp'] <= 0) return null;
    $price = (float) $lp['ltp'];
    $prev = isset($lp['close']) && is_numeric($lp['close']) ? (float) $lp['close'] : null;
    $change = isset($lp['dayChange']) && is_numeric($lp['dayChange']) ? (float) $lp['dayChange'] : ($prev !== null ? $price - $prev : null);
    $pct = isset($lp['dayChangePerc']) && is_numeric($lp['dayChangePerc']) ? (float) $lp['dayChangePerc'] : ($prev ? (($price - $prev) / $prev) * 100 : null);
    $time = null;
    foreach (array('lastTradeTime', 'tsInMillis') as $k) {
        if (!empty($lp[$k])) { $v = (float) $lp[$k]; if ($v > 1e12) $v = $v / 1000; $time = (int) $v; break; }
    }
    return array(
        'id' => $id,
        'name' => $cat['name'],
        'unit' => $cat['unit'],
        'prec' => $cat['prec'],
        'token' => $contract['token'],
        'contract_id' => $contract['contract_id'],
        'contract_name' => $contract['name'],
        'expiry' => $contract['expiry'],
        'lot' => $contract['lot'],
        'price' => $price,
        'prev' => $prev,
        'change' => $change,
        'change_pct' => $pct,
        'open' => isset($lp['open']) && is_numeric($lp['open']) ? (float) $lp['open'] : null,
        'high' => isset($lp['high']) && is_numeric($lp['high']) ? (float) $lp['high'] : null,
        'low' => isset($lp['low']) && is_numeric($lp['low']) ? (float) $lp['low'] : null,
        'volume' => isset($lp['volume']) && is_numeric($lp['volume']) ? (float) $lp['volume'] : null,
        'oi' => isset($lp['openInterest']) && is_numeric($lp['openInterest']) ? (float) $lp['openInterest'] : null,
        'oi_change_pct' => isset($lp['oiDayChangePerc']) && is_numeric($lp['oiDayChangePerc']) ? (float) $lp['oiDayChangePerc'] : null,
        'year_high' => isset($lp['yearHighPrice']) && is_numeric($lp['yearHighPrice']) ? (float) $lp['yearHighPrice'] : null,
        'year_low' => isset($lp['yearLowPrice']) && is_numeric($lp['yearLowPrice']) ? (float) $lp['yearLowPrice'] : null,
        'time' => $time,
    );
}

function shmcx_rest_quotes() {
    $cached = get_transient('shmcx_quotes_v1');
    if (is_array($cached)) return shmcx_json($cached, 200, 3);
    $cat = shmcx_catalog();
    $ids = array_keys($cat);
    $contracts = shmcx_get_contracts($ids);
    $urls = array();
    foreach ($contracts as $id => $c) $urls[$id] = shmcx_quote_url($c['token']);
    $res = $urls ? shmcx_multi_get($urls, 'application/json', 10) : array();
    $items = array();
    foreach ($contracts as $id => $c) {
        if (empty($res[$id]) || $res[$id]['code'] !== 200) continue;
        $q = shmcx_norm_quote($id, $cat[$id], $c, $res[$id]['body']);
        if ($q) $items[$id] = $q;
    }
    if (!$items) {
        $last = get_transient('shmcx_quotes_last_v1');
        if (is_array($last)) { $last['stale'] = true; return shmcx_json($last, 200, 0); }
        return shmcx_json(array('ok' => false, 'error' => 'upstream_unavailable', 'message' => 'MCX quotes could not be loaded.'), 502, 0);
    }
    $out = array('ok' => true, 'source' => 'MCX via Groww', 'as_of' => gmdate('c'), 'stale' => false, 'items' => $items);
    set_transient('shmcx_quotes_v1', $out, 4);
    set_transient('shmcx_quotes_last_v1', $out, SHMCX_LAST_TTL);
    return shmcx_json($out, 200, 3);
}

function shmcx_fetch_chart_once($id, $range, $cat, $contracts) {
    $ranges = shmcx_ranges();
    if (!isset($contracts[$id])) return array('err' => 'contract_unavailable');
    $c = $contracts[$id];
    $chart_url = 'https://groww.in/v1/api/commodity_fo/charting_service/v2/chart/delayed/exchange/MCX/segment/COMMODITY/' . rawurlencode($c['token']) . '/' . $ranges[$range];
    $res = shmcx_multi_get(array('chart' => $chart_url, 'live' => shmcx_quote_url($c['token'])), 'application/json', 12);
    if (empty($res['chart']) || $res['chart']['code'] !== 200) return array('err' => 'chart_http', 'retry_contract' => true);
    $j = json_decode($res['chart']['body'], true);
    $raw = is_array($j) && isset($j['candles']) && is_array($j['candles']) ? $j['candles'] : array();
    $bars = array();
    $seen = array();
    foreach ($raw as $row) {
        if (!is_array($row) || count($row) < 5) continue;
        $t = (int) $row[0];
        $o = isset($row[1]) && is_numeric($row[1]) ? (float) $row[1] : null;
        $h = isset($row[2]) && is_numeric($row[2]) ? (float) $row[2] : null;
        $l = isset($row[3]) && is_numeric($row[3]) ? (float) $row[3] : null;
        $cl = isset($row[4]) && is_numeric($row[4]) ? (float) $row[4] : null;
        $v = isset($row[5]) && is_numeric($row[5]) ? (float) $row[5] : 0;
        if (!$t || $o === null || $h === null || $l === null || $cl === null || $cl <= 0) continue;
        $bars[$t] = array('time' => $t, 'open' => $o, 'high' => $h, 'low' => $l, 'close' => $cl, 'volume' => $v);
        $seen[$t] = true;
    }
    if (!$bars) return array('err' => 'chart_empty', 'retry_contract' => true);
    ksort($bars);
    $bars = array_values($bars);
    $q = !empty($res['live']) && $res['live']['code'] === 200 ? shmcx_norm_quote($id, $cat, $c, $res['live']['body']) : null;
    $last = $bars[count($bars) - 1];
    $prevBar = count($bars) > 1 ? $bars[count($bars) - 2] : $last;
    $price = $q ? $q['price'] : $last['close'];
    $prev = $q && $q['prev'] !== null ? $q['prev'] : $prevBar['close'];
    $change = $q && $q['change'] !== null ? $q['change'] : $price - $prev;
    $pct = $q && $q['change_pct'] !== null ? $q['change_pct'] : ($prev ? (($price - $prev) / $prev) * 100 : null);
    return array(
        'ok' => true,
        'id' => $id,
        'range' => $range,
        'source' => 'MCX via Groww',
        'as_of' => gmdate('c'),
        'stale' => false,
        'contract' => array('token' => $c['token'], 'contract_id' => $c['contract_id'], 'name' => $c['name'], 'expiry' => $c['expiry'], 'lot' => $c['lot']),
        'quote' => array(
            'price' => $price, 'prev' => $prev, 'change' => $change, 'change_pct' => $pct,
            'open' => $q ? $q['open'] : $last['open'], 'high' => $q ? $q['high'] : $last['high'], 'low' => $q ? $q['low'] : $last['low'],
            'volume' => $q && $q['volume'] !== null ? $q['volume'] : $last['volume'],
            'oi' => $q ? $q['oi'] : null,
            'year_high' => $q ? $q['year_high'] : null,
            'year_low' => $q ? $q['year_low'] : null,
            'time' => $q && $q['time'] ? $q['time'] : $last['time'],
        ),
        'bars' => $bars,
    );
}

function shmcx_rest_chart($request) {
    $id = sanitize_key((string) $request->get_param('id'));
    $range = strtoupper(trim((string) $request->get_param('range')));
    $cat = shmcx_catalog();
    $ranges = shmcx_ranges();
    if (!isset($cat[$id]) || !isset($ranges[$range])) {
        return shmcx_json(array('ok' => false, 'error' => 'bad_request', 'message' => 'Unknown commodity or range.'), 400, 0);
    }
    $ck = 'shmcx_chart_' . $id . '_' . $range;
    $cached = get_transient($ck);
    if (is_array($cached)) return shmcx_json($cached, 200, 3);
    $contracts = shmcx_get_contracts(array($id));
    $out = shmcx_fetch_chart_once($id, $range, $cat, $contracts);
    if (!empty($out['err']) && !empty($out['retry_contract'])) {
        // Contract may have rolled (new expiry token): drop the cached token and resolve once more.
        delete_transient('shmcx_contract_' . $id);
        $contracts = shmcx_get_contracts(array($id), array($id));
        $out = shmcx_fetch_chart_once($id, $range, $cat, $contracts);
    }
    if (empty($out['ok'])) {
        $last = get_transient('shmcx_last_' . $id . '_' . $range);
        if (is_array($last)) { $last['stale'] = true; return shmcx_json($last, 200, 0); }
        return shmcx_json(array('ok' => false, 'error' => 'upstream_unavailable', 'message' => 'MCX chart data could not be loaded.'), 502, 0);
    }
    set_transient($ck, $out, 5);
    set_transient('shmcx_last_' . $id . '_' . $range, $out, SHMCX_LAST_TTL);
    return shmcx_json($out, 200, 3);
}
