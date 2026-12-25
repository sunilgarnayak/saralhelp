<?php
/**
 * Plugin Name: SaralHelp Markets - Intraday Chart API
 * Description: Intraday candles for the stock desk and the markets chart on /finance/ -> Markets.
 *     GET /wp-json/saralhelp/v1/markets/intraday?symbol=RELIANCE&interval=1m|3m|5m|10m|15m|1h|4h
 *     symbol also takes the site's index names (^NSEI, ^NSEBANK, ^BSESN, ^CNXIT, ^INDIAVIX).
 *   Source: Groww's public charting JSON (NSE and BSE cash segment, indices included, the same feed
 *   behind the option-chain endpoint). Yahoo is not used: MilesWeb cannot open a connection to any Yahoo host (cURL 28 on
 *   query1/query2/finance.yahoo.com, while groww.in answers in ~250 ms), and Yahoo sends no CORS
 *   header, so the browser cannot read it either. Groww serves 1-minute bars over ~8 trading days,
 *   3m/5m/10m/15m over ~60 days, 60m over the longer window below - no 3m bar is built by hand.
 *   While NSE is open the payload also carries ltp / ltpAt / ltpVolume from the live price tick
 *   (tr_live_prices .../latest, itself cached 5 s), so a chart can move the forming candle between
 *   polls instead of only once a minute. Only a trade from the last 15 minutes counts as a tick.
 *   Transient cache: 8 s while NSE is open, 10 min otherwise; the last good snapshot is served
 *   with stale=true for up to 6 h. US symbols are not served by this source: the endpoint answers
 *   ok=true with zero bars and the desk says so instead of drawing an empty chart.
 */
if (!defined('ABSPATH')) exit;

define('SHMINT_UA', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
define('SHMINT_TTL_LAST', 21600);
define('SHMINT_MAX_BARS', 4000);

/* Index names our own charts use (Yahoo style) => [Groww CASH symbol, exchange]. Verified 2026-12-25:
   NSE CASH/NIFTY, CASH/BANKNIFTY, CASH/NIFTYIT, CASH/INDIAVIX, CASH/NIFTYJR, CASH/NIFTY500 and
   BSE CASH/SENSEX all return bars. A name that is not here falls through to the plain-symbol path. */
define('SHMINT_ALIAS', array(
    '^NSEI' => array('NIFTY', 'NSE'), 'NIFTY' => array('NIFTY', 'NSE'), 'NIFTY50' => array('NIFTY', 'NSE'), 'NIFTY 50' => array('NIFTY', 'NSE'),
    '^NSEBANK' => array('BANKNIFTY', 'NSE'), 'BANKNIFTY' => array('BANKNIFTY', 'NSE'), 'NIFTY BANK' => array('BANKNIFTY', 'NSE'),
    '^CNXIT' => array('NIFTYIT', 'NSE'), 'NIFTYIT' => array('NIFTYIT', 'NSE'), 'NIFTY IT' => array('NIFTYIT', 'NSE'),
    '^INDIAVIX' => array('INDIAVIX', 'NSE'), 'INDIAVIX' => array('INDIAVIX', 'NSE'),
    '^NSMIDCP' => array('NIFTYJR', 'NSE'), '^CNX500' => array('NIFTY500', 'NSE'),
    '^BSESN' => array('SENSEX', 'BSE'), 'SENSEX' => array('SENSEX', 'BSE'),
));

/* interval => [Groww intervalInMinutes, days of history to ask for]. */
define('SHMINT_MAP', array(
    '1m' => array(1, 8),
    '3m' => array(3, 20),
    '5m' => array(5, 60),
    '10m' => array(10, 60),
    '15m' => array(15, 60),
    '1h' => array(60, 180),
    '4h' => array(240, 365),
));

add_action('rest_api_init', function () {
    register_rest_route('saralhelp/v1', '/markets/intraday', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmint_rest',
    ));
});

function shmint_json($data, $status = 200) {
    $r = new WP_REST_Response($data, $status);
    $r->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    $r->header('Pragma', 'no-cache');
    $r->header('X-LiteSpeed-Cache-Control', 'no-cache');
    return $r;
}

function shmint_market_open() {
    $now = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
    if ((int) $now->format('N') > 5) return false;
    $mins = ((int) $now->format('G')) * 60 + (int) $now->format('i');
    return ($mins >= 555 && $mins <= 930); // 09:15 .. 15:30 IST
}

/* RELIANCE.NS / RELIANCE.BO / reliance -> [symbol, exchange]. Index names resolve through
   SHMINT_ALIAS. Anything left with a dot is a US ticker, which this source does not carry. */
function shmint_parts($raw) {
    $raw = strtoupper(trim(preg_replace('/\s+/', ' ', (string) $raw)));
    if (isset(SHMINT_ALIAS[$raw])) return SHMINT_ALIAS[$raw];
    $s = strtoupper(preg_replace('/[^A-Za-z0-9.&_-]/', '', $raw));
    $ex = 'NSE';
    if (substr($s, -3) === '.NS') $s = substr($s, 0, -3);
    else if (substr($s, -3) === '.BO') { $s = substr($s, 0, -3); $ex = 'BSE'; }
    else if (strpos($s, '.') !== false) $s = strtok($s, '.'); // US class shares (BRK.B) keep the stem only
    if ($s === '') return array(null, null);
    // A dot left in the middle means a suffixed symbol we never saw on NSE; keep it as US.
    if (strpos($s, '.') !== false) { $ex = 'US'; }
    return array($s, $ex);
}

function shmint_bars($sym, $ex, $mins, $days) {
    $end = (int) (microtime(true) * 1000);
    $start = $end - $days * 86400000;
    $url = 'https://groww.in/v1/api/charting_service/v2/chart/exchange/' . $ex
        . '/segment/CASH/' . rawurlencode($sym)
        . '?intervalInMinutes=' . (int) $mins . '&startTimeInMillis=' . $start . '&endTimeInMillis=' . $end;
    $res = wp_remote_get($url, array(
        'timeout' => 10,
        'redirection' => 2,
        'headers' => array(
            'User-Agent' => SHMINT_UA,
            'Accept' => 'application/json, text/plain, */*',
            'Accept-Language' => 'en-IN,en;q=0.9',
            'Referer' => 'https://groww.in/stocks/' . strtolower($sym),
        ),
    ));
    if (is_wp_error($res)) return null;
    if ((int) wp_remote_retrieve_response_code($res) !== 200) return null;
    $j = json_decode(ltrim((string) wp_remote_retrieve_body($res), "\xEF\xBB\xBF"), true);
    if (!is_array($j) || !isset($j['candles']) || !is_array($j['candles'])) return null;
    $bars = array();
    foreach ($j['candles'] as $c) {
        if (!is_array($c) || count($c) < 5) continue;
        $bars[] = array(
            (int) $c[0],
            round((float) $c[1], 4), round((float) $c[2], 4), round((float) $c[3], 4), round((float) $c[4], 4),
            isset($c[5]) ? (int) $c[5] : 0,
        );
    }
    return array($bars, isset($j['closingPrice']) ? $j['closingPrice'] : null, $url);
}

/* The last traded price, for moving the forming candle between polls. 5 s cache because every
   intraday interval of the same symbol asks for it. Null means "no tick known", never a made-up one. */
function shmint_live($sym, $ex) {
    $cid = 'shmint_ltp_' . md5($sym);
    $hit = get_transient($cid);
    if (is_array($hit)) return $hit;
    if ($ex !== 'NSE') return null;
    $res = wp_remote_get('https://groww.in/v1/api/stocks_data/v1/tr_live_prices/exchange/NSE/segment/CASH/'
        . rawurlencode($sym) . '/latest', array(
        'timeout' => 8,
        'headers' => array(
            'User-Agent' => SHMINT_UA,
            'Accept' => 'application/json, text/plain, */*',
            'Referer' => 'https://groww.in/stocks/' . strtolower($sym),
        ),
    ));
    if (is_wp_error($res) || (int) wp_remote_retrieve_response_code($res) !== 200) return null;
    $j = json_decode(ltrim((string) wp_remote_retrieve_body($res), "\xEF\xBB\xBF"), true);
    if (!is_array($j) || !isset($j['ltp']) || !is_numeric($j['ltp'])) return null;
    // The index tick endpoint answers with an old session (NIFTY came back as 2023-11-10). An old
    // tick would move today's forming candle to the wrong price, so only a recent trade is a tick.
    if (!isset($j['lastTradeTime']) || abs(time() - (int) $j['lastTradeTime']) > 900) return null;
    $out = array(
        'ltp' => round((float) $j['ltp'], 4),
        'ltpAt' => isset($j['lastTradeTime']) ? gmdate('c', (int) $j['lastTradeTime']) : gmdate('c'),
        'ltpVolume' => isset($j['volume']) ? (int) $j['volume'] : null,
    );
    set_transient($cid, $out, 5);
    return $out;
}

function shmint_rest($req) {
    list($sym, $ex) = shmint_parts((string) $req->get_param('symbol'));
    $interval = strtolower(trim((string) $req->get_param('interval')));
    $map = SHMINT_MAP;
    if (!isset($map[$interval])) $interval = '5m';
    if ($sym === null) {
        return shmint_json(array('ok' => false, 'error' => 'bad_symbol', 'message' => 'A ticker symbol is required.'), 400);
    }
    list($mins, $days) = $map[$interval];

    $open = shmint_market_open();
    $live = $open ? shmint_live($sym, $ex) : null;
    $cacheId = md5($sym . '|' . $interval);
    $hit = get_transient('shmint_' . $cacheId . '_v1');
    if (is_array($hit) && !empty($hit['bars'])) {
        $hit['marketOpen'] = $open;
        if ($live) { $hit['ltp'] = $live['ltp']; $hit['ltpAt'] = $live['ltpAt']; $hit['ltpVolume'] = $live['ltpVolume']; }
        return shmint_json($hit);
    }

    $got = shmint_bars($sym, $ex, $mins, $days);
    if ($got) {
        list($bars, $close, $url) = $got;
        $data = array(
            'ok' => true,
            'symbol' => $sym,
            'exchange' => $ex,
            'interval' => $interval,
            'intervalInMinutes' => $mins,
            'bars' => array_slice($bars, -SHMINT_MAX_BARS),
            'count' => min(count($bars), SHMINT_MAX_BARS),
            'close' => is_numeric($close) ? round((float) $close, 4) : null,
            'updatedAt' => gmdate('c'),
            'source' => 'Groww',
            'marketOpen' => $open,
            'stale' => false,
        );
        if ($live) { $data['ltp'] = $live['ltp']; $data['ltpAt'] = $live['ltpAt']; $data['ltpVolume'] = $live['ltpVolume']; }
        // An empty answer from a reachable source is a real answer (US symbols): cache it shorter.
        set_transient('shmint_' . $cacheId . '_v1', $data, $bars ? ($open ? 8 : 600) : 120);
        if ($bars) set_transient('shmint_last_' . $cacheId . '_v1', $data, SHMINT_TTL_LAST);
        return shmint_json($data);
    }

    $last = get_transient('shmint_last_' . $cacheId . '_v1');
    if (is_array($last) && !empty($last['bars'])) {
        $last['stale'] = true;
        $last['marketOpen'] = $open;
        return shmint_json($last);
    }
    return shmint_json(array(
        'ok' => false,
        'error' => 'intraday_unavailable',
        'message' => 'Intraday candles are unavailable right now.',
        'symbol' => $sym,
        'interval' => $interval,
        'marketOpen' => $open,
    ), 502);
}
