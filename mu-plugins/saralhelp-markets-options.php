<?php
/**
 * Plugin Name: SaralHelp Markets - Index Option Chain API
 * Description: Live NIFTY 50 / NIFTY Bank option chain for /finance/ -> Markets -> Live Indices,
 *   shown just above the Top Gainers / Top Losers decks.
 *     GET /wp-json/saralhelp/v1/markets/option-chain?underlying=nifty|nifty-bank&strikes=11
 *   Source: Groww's public option-chain JSON (NSE prices). Normalised server-side to an
 *   around-the-money window (default 11 strikes, odd, 5..21) so the browser polls a ~2 KB payload
 *   instead of the full chain. Transient cache: 4 s while NSE is open, 60 s otherwise. When the
 *   upstream cannot be reached the last good snapshot is served with stale=true for up to 6 h
 *   (its original updatedAt is kept); with no snapshot at all the endpoint answers 502 and the
 *   page shows an explicit unavailable state. Nothing is estimated: missing values stay null.
 */
if (!defined('ABSPATH')) exit;

define('SHMOPT_SLUGS', array('nifty' => 'nifty', 'nifty-bank' => 'nifty-bank'));
define('SHMOPT_UA', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
define('SHMOPT_TTL_LAST', 21600); // last good snapshot fallback: 6 hours

add_action('rest_api_init', function () {
    register_rest_route('saralhelp/v1', '/markets/option-chain', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmopt_rest_chain',
    ));
});

function shmopt_json($data, $status = 200) {
    $r = new WP_REST_Response($data, $status);
    // Never edge-cache: the widget polls this every few seconds during market hours.
    $r->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    $r->header('Pragma', 'no-cache');
    $r->header('X-LiteSpeed-Cache-Control', 'no-cache');
    return $r;
}

function shmopt_market_open() {
    $now = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
    $dow = (int) $now->format('N'); // 1 = Mon .. 7 = Sun
    if ($dow > 5) return false;
    $mins = ((int) $now->format('G')) * 60 + (int) $now->format('i');
    return ($mins >= 555 && $mins <= 930); // 09:15 .. 15:30 IST
}

function shmopt_fetch_json($url, $referer) {
    $res = wp_remote_get($url, array(
        'timeout' => 8,
        'redirection' => 2,
        'headers' => array(
            'User-Agent' => SHMOPT_UA,
            'Accept' => 'application/json, text/plain, */*',
            'Accept-Language' => 'en-IN,en;q=0.9',
            'Referer' => $referer,
        ),
    ));
    if (is_wp_error($res)) return array(null, 'http_error');
    $code = (int) wp_remote_retrieve_response_code($res);
    if ($code !== 200) return array(null, 'http_' . $code);
    $body = ltrim((string) wp_remote_retrieve_body($res), "\xEF\xBB\xBF");
    $j = json_decode($body, true);
    if (!is_array($j)) return array(null, 'bad_json');
    return array($j, '');
}

function shmopt_num($v, $dec = 2) {
    return (is_numeric($v) ? round((float) $v, $dec) : null);
}

function shmopt_leg($leg) {
    if (!is_array($leg) || empty($leg['liveData']) || !is_array($leg['liveData'])) return null;
    $ld = $leg['liveData'];
    if (!isset($ld['ltp']) || !is_numeric($ld['ltp'])) return null;
    $g = (isset($leg['greeks']) && is_array($leg['greeks'])) ? $leg['greeks'] : array();
    return array(
        'ltp' => shmopt_num($ld['ltp']),
        'chg' => shmopt_num(isset($ld['dayChange']) ? $ld['dayChange'] : null),
        'chgPct' => shmopt_num(isset($ld['dayChangePerc']) ? $ld['dayChangePerc'] : null),
        'oi' => (isset($ld['oi']) && is_numeric($ld['oi'])) ? (int) $ld['oi'] : null,
        'iv' => shmopt_num(isset($g['iv']) ? $g['iv'] : null),
    );
}

// Does a contract's display name (e.g. "NIFTY 29 Dec '26 - 25250 Call") belong to the expiry YYYY-MM-DD?
function shmopt_matches_expiry($name, $expiry) {
    if (!is_string($name) || $name === '' || !$expiry) return false;
    $dt = DateTime::createFromFormat('Y-m-d', $expiry);
    if (!$dt) return false;
    if (!preg_match('/(\d{1,2})\s+([A-Za-z]{3})\s+\'?(\d{2})/', $name, $m)) return false;
    $months = array('jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sep' => 9, 'oct' => 10, 'nov' => 11, 'dec' => 12);
    $mon = isset($months[strtolower($m[2])]) ? $months[strtolower($m[2])] : 0;
    return ((int) $m[1] === (int) $dt->format('j')) && ($mon === (int) $dt->format('n')) && ((int) $m[3] === (int) $dt->format('y'));
}

function shmopt_normalize($j, $slug, $want) {
    if (!is_array($j) || empty($j['optionChain']) || empty($j['optionChain']['optionContracts']) || !is_array($j['optionChain']['optionContracts'])) return null;
    $oc = $j['optionChain'];
    $contracts = $oc['optionContracts'];
    $agg = (isset($oc['aggregatedDetails']) && is_array($oc['aggregatedDetails'])) ? $oc['aggregatedDetails'] : array();
    $company = (isset($j['company']) && is_array($j['company'])) ? $j['company'] : array();
    $live = (isset($company['liveData']) && is_array($company['liveData'])) ? $company['liveData'] : array();

    $expiry = isset($agg['currentExpiry']) ? (string) $agg['currentExpiry'] : '';
    $dt = $expiry ? DateTime::createFromFormat('Y-m-d', $expiry) : null;
    $expiryLabel = $dt ? $dt->format('j M Y') : $expiry;

    $scoped = array();
    if ($expiry) {
        foreach ($contracts as $c) {
            $ceName = (isset($c['ce']['displayName']) ? $c['ce']['displayName'] : '');
            $peName = (isset($c['pe']['displayName']) ? $c['pe']['displayName'] : '');
            if (shmopt_matches_expiry($ceName, $expiry) || shmopt_matches_expiry($peName, $expiry)) $scoped[] = $c;
        }
    }
    if (!$scoped) $scoped = $contracts;

    $rows = array();
    foreach ($scoped as $c) {
        if (!isset($c['strikePrice']) || !is_numeric($c['strikePrice'])) continue;
        $strike = round(((float) $c['strikePrice']) / 100, 2);
        if ($strike <= 0) continue;
        $rows[] = array(
            'strike' => $strike,
            'ce' => shmopt_leg(isset($c['ce']) ? $c['ce'] : null),
            'pe' => shmopt_leg(isset($c['pe']) ? $c['pe'] : null),
        );
    }
    if (!$rows) return null;
    usort($rows, function ($a, $b) { return $a['strike'] == $b['strike'] ? 0 : ($a['strike'] < $b['strike'] ? -1 : 1); });

    $ltp = shmopt_num(isset($live['ltp']) ? $live['ltp'] : null);
    $atm = null;
    if ($ltp !== null) {
        $best = null;
        foreach ($rows as $r) {
            $d = abs($r['strike'] - $ltp);
            if ($best === null || $d < $best) { $best = $d; $atm = $r['strike']; }
        }
    }
    $idx = 0;
    if ($atm !== null) {
        foreach ($rows as $i => $r) { if ($r['strike'] == $atm) { $idx = $i; break; } }
    } else {
        $idx = (int) floor(count($rows) / 2);
        $atm = $rows[$idx]['strike'];
    }
    $half = (int) floor($want / 2);
    $start = max(0, min(count($rows) - $want, $idx - $half));
    $window = array_slice($rows, $start, $want);
    foreach ($window as &$r) { $r['atm'] = ($r['strike'] == $atm); }
    unset($r);

    return array(
        'ok' => true,
        'underlying' => array(
            'slug' => $slug,
            'symbol' => isset($company['symbol']) ? (string) $company['symbol'] : strtoupper($slug),
            'name' => isset($company['name']) ? (string) $company['name'] : strtoupper($slug),
            'ltp' => $ltp,
            'change' => shmopt_num(isset($live['dayChange']) ? $live['dayChange'] : null),
            'changePct' => shmopt_num(isset($live['dayChangePerc']) ? $live['dayChangePerc'] : null),
            'prevClose' => shmopt_num(isset($live['close']) ? $live['close'] : null),
        ),
        'expiry' => $expiry,
        'expiryLabel' => $expiryLabel,
        'lotSize' => (isset($agg['lotSize']) && is_numeric($agg['lotSize'])) ? (int) $agg['lotSize'] : null,
        'atm' => $atm,
        'strikes' => count($window),
        'rows' => $window,
        'updatedAt' => gmdate('c'),
        'source' => 'Groww',
        'exchange' => 'NSE',
        'marketOpen' => shmopt_market_open(),
        'stale' => false,
    );
}

function shmopt_rest_chain($req) {
    $raw = strtolower(trim((string) $req->get_param('underlying')));
    $slugs = SHMOPT_SLUGS;
    if (!isset($slugs[$raw])) $raw = 'nifty';
    $slug = $slugs[$raw];

    $want = (int) $req->get_param('strikes');
    if ($want < 5 || $want > 21) $want = 11;
    if ($want % 2 === 0) $want++;

    $open = shmopt_market_open();
    $cacheKey = 'shmopt_chain_' . $slug . '_' . $want . '_v1';
    $hit = get_transient($cacheKey);
    if (is_array($hit) && !empty($hit['rows'])) {
        $hit['marketOpen'] = $open;
        return shmopt_json($hit);
    }

    $url = 'https://groww.in/v1/pro-option-chain/' . rawurlencode($slug) . '?responseStructure=LIST';
    $referer = 'https://groww.in/options/' . ($slug === 'nifty-bank' ? 'bank-nifty-option-chain' : 'nifty-option-chain');
    list($j, $err) = shmopt_fetch_json($url, $referer);
    $data = $j ? shmopt_normalize($j, $slug, $want) : null;

    if (is_array($data)) {
        $data['marketOpen'] = $open;
        $data['stale'] = false;
        set_transient($cacheKey, $data, $open ? 4 : 60);
        set_transient('shmopt_last_' . $slug . '_' . $want . '_v1', $data, SHMOPT_TTL_LAST);
        return shmopt_json($data);
    }

    $last = get_transient('shmopt_last_' . $slug . '_' . $want . '_v1');
    if (is_array($last) && !empty($last['rows'])) {
        $last['stale'] = true;
        $last['marketOpen'] = $open;
        return shmopt_json($last);
    }
    return shmopt_json(array(
        'ok' => false,
        'error' => 'option_chain_unavailable',
        'message' => 'Live option chain is unavailable right now.',
        'detail' => $j ? 'normalize_failed' : $err,
        'marketOpen' => $open,
    ), 502);
}
