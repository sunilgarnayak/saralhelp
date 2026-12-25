<?php
/**
 * Plugin Name: SaralHelp Markets — Company Search & Fundamentals API
 * Description: Cache-first read API for /finance/ -> Markets -> Stock Fundamentals.
 *   GET /wp-json/saralhelp/v1/markets/search?q=&limit=16
 *   GET /wp-json/saralhelp/v1/markets/company/{symbol}/overview
 *   GET /wp-json/saralhelp/v1/markets/company/{symbol}/statements
 * Data: nightly R2 snapshot published by agent/finance/refresh-fundamentals.mjs
 * (media/site/data/stock-search.json + stock/{KEY}.json) + live quote merge from finance-live.json
 * + on-demand Screener.in filings adapter for Indian NSE equities (12h transient cache, 10m
 * failure cooldown). Nothing is estimated: missing values stay null.
 */
if (!defined('ABSPATH')) exit;

define('SHMFD_DATA', 'https://saralhelp.com/media/site/data/');
define('SHMFD_UA', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
if (!defined('SHMFD_QUOTES_BASE')) define('SHMFD_QUOTES_BASE', 'https://saralhelp.com/quotes'); // Cloudflare quotes Worker (chart proxy; see cloudflare/quotes-worker.mjs)

add_action('rest_api_init', function () {
    register_rest_route('saralhelp/v1', '/markets/search', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmfd_rest_search',
    ));
    register_rest_route('saralhelp/v1', '/markets/company/(?P<symbol>[^/]+)/overview', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmfd_rest_overview',
    ));
    register_rest_route('saralhelp/v1', '/markets/company/(?P<symbol>[^/]+)/statements', array(
        'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => 'shmfd_rest_statements',
    ));
});

function shmfd_json($data, $status = 200, $maxAge = 60) {
    $r = new WP_REST_Response($data, $status);
    $r->header('Cache-Control', $maxAge > 0 ? 'public, max-age=' . (int) $maxAge . ', stale-while-revalidate=120' : 'no-cache');
    return $r;
}
function shmfd_err($code, $msg, $status = 502) {
    return shmfd_json(array('error' => $code, 'message' => $msg), $status, 0);
}
function shmfd_key($symbol) {
    return trim(preg_replace('/[^A-Z0-9]+/', '_', strtoupper(ltrim(trim((string) $symbol), '^'))), '_');
}
function shmfd_clean_symbol($raw) {
    $s = strtoupper(trim(rawurldecode((string) $raw)));
    return preg_match('/^[A-Z0-9^.\-=&]{1,28}$/', $s) ? $s : '';
}
function shmfd_http($url, $accept = 'application/json', $timeout = 10) {
    $res = wp_remote_get($url, array(
        'timeout' => $timeout,
        'redirection' => 3,
        'headers' => array('User-Agent' => SHMFD_UA, 'Accept' => $accept, 'Accept-Language' => 'en-IN,en;q=0.9'),
    ));
    if (is_wp_error($res)) return array(0, '');
    return array((int) wp_remote_retrieve_response_code($res), (string) wp_remote_retrieve_body($res));
}
function shmfd_fetch_json($url, $timeout = 10) {
    list($code, $body) = shmfd_http($url, 'application/json', $timeout);
    if ($code !== 200) return null;
    $j = json_decode($body, true);
    return is_array($j) ? $j : null;
}

/* ---------- cached sources ---------- */
function shmfd_index() {
    $hit = get_transient('shmfd_index_v1');
    if (is_array($hit)) return $hit;
    $j = shmfd_fetch_json(SHMFD_DATA . 'stock-search.json', 10);
    if (!$j || empty($j['items']) || !is_array($j['items'])) return null;
    set_transient('shmfd_index_v1', $j, 1800);
    return $j;
}
function shmfd_live() {
    $hit = get_transient('shmfd_live_v1');
    if (is_array($hit)) return $hit;
    $j = shmfd_fetch_json(SHMFD_DATA . 'finance-live.json', 6);
    if (!$j || empty($j['quotes'])) return array();
    set_transient('shmfd_live_v1', $j, 60);
    return $j;
}
/* ---------- all-symbols directory (R2 symbols/*.json, weekly publisher) ---------- */
function shmfd_directory_chunk($chunk) {
    $tkey = 'shmfd_dir_' . $chunk;
    $hit = get_transient($tkey);
    if (is_array($hit)) return $hit;
    $j = shmfd_fetch_json(SHMFD_DATA . 'symbols/' . $chunk . '.json', 10);
    $rows = array();
    if ($j && !empty($j['rows']) && is_array($j['rows'])) {
        foreach ($j['rows'] as $r) {
            if (!is_array($r) || count($r) < 5) continue;
            $sym = (string) $r[0];
            $rows[] = array(
                'symbol' => $sym,
                'key' => shmfd_key($sym),
                'ticker' => preg_replace('/\.NS$/', '', preg_replace('/^\^/', '', $sym)),
                'name' => (string) $r[1],
                'exchange' => (string) $r[2], 'exchangeLabel' => (string) $r[2],
                'isin' => null, 'type' => (string) $r[4], 'currency' => (string) $r[3],
                'sector' => null, 'industry' => null, 'aliases' => array(),
                'price' => null, 'change' => null, 'changePct' => null, 'spark' => array(), 'marketCap' => null,
            );
        }
    }
    set_transient($tkey, $rows, 1800);
    return $rows;
}
function shmfd_directory_find($symbol) {
    foreach (array('IN', 'BSE', 'GLOBAL', 'WORLD', 'US') as $chunk) {
        foreach (shmfd_directory_chunk($chunk) as $it) {
            if (strcasecmp($it['symbol'], $symbol) === 0) return $it;
        }
    }
    return null;
}
function shmfd_find_index_item($symbol) {
    $idx = shmfd_index();
    if (!$idx) return null;
    foreach ($idx['items'] as $it) {
        if (strcasecmp($it['symbol'], $symbol) === 0) return $it;
    }
    return null;
}
/* Resolve a user/URL symbol to the canonical snapshot symbol: RELIANCE -> RELIANCE.NS, NSEI -> ^NSEI,
   keys like RELIANCE_NS -> RELIANCE.NS, plus directory tickers. Keeps plain hash links working. */
function shmfd_resolve_symbol($raw) {
    $sym = shmfd_clean_symbol($raw);
    if ($sym === '') return '';
    $aliases = array('NIFTY' => '^NSEI', 'NIFTY50' => '^NSEI', 'SENSEX' => '^BSESN', 'BANKNIFTY' => '^NSEBANK');
    if (isset($aliases[$sym])) return $aliases[$sym];
    $idx = shmfd_index();
    if ($idx && !empty($idx['items']) && is_array($idx['items'])) {
        foreach ($idx['items'] as $it) {
            if (isset($it['symbol']) && strcasecmp($it['symbol'], $sym) === 0) return $it['symbol'];
            if (!empty($it['key']) && strcasecmp($it['key'], $sym) === 0 && !empty($it['symbol'])) return $it['symbol'];
        }
        $fallback = null;
        foreach ($idx['items'] as $it) {
            if (!empty($it['ticker']) && strcasecmp($it['ticker'], $sym) === 0 && !empty($it['symbol'])) {
                if (preg_match('/\.NS$/i', $it['symbol'])) return $it['symbol'];
                if (!$fallback) $fallback = $it['symbol'];
            }
        }
        if ($fallback) return $fallback;
    }
    if (strpos($sym, '^') === 0 || strpos($sym, '.') !== false) return $sym;
    foreach (array('.NS', '.BO') as $suf) {
        if (shmfd_find_index_item($sym . $suf)) return $sym . $suf;
    }
    foreach (array('IN', 'BSE', 'GLOBAL', 'WORLD', 'US') as $chunk) {
        foreach (shmfd_directory_chunk($chunk) as $it) {
            if (!empty($it['ticker']) && strcasecmp($it['ticker'], $sym) === 0 && !empty($it['symbol'])) return $it['symbol'];
        }
    }
    return $sym;
}
function shmfd_company($symbol) {
    $sym = shmfd_resolve_symbol($symbol);
    if ($sym === '') return null;
    $tkey = 'shmfd_co_' . md5($sym);
    $hit = get_transient($tkey);
    if (is_array($hit)) return $hit;
    $item = shmfd_find_index_item($sym);
    $key = $item && !empty($item['key']) ? $item['key'] : shmfd_key($sym);
    $j = shmfd_fetch_json(SHMFD_DATA . 'stock/' . rawurlencode($key) . '.json', 10);
    if (!$j || empty($j['meta'])) return null;
    set_transient($tkey, $j, 300);
    return $j;
}

/* ---------- live quote merge + meta ---------- */
function shmfd_decorate_meta($payload, $live) {
    $meta = isset($payload['meta']) ? $payload['meta'] : array();
    $symbol = isset($meta['symbol']) ? $meta['symbol'] : '';
    $snapAsOf = isset($meta['asOf']) ? $meta['asOf'] : gmdate('c');
    $asOf = $snapAsOf;
    $liveMerged = false;
    if (!empty($live['quotes'][$symbol]) && !empty($live['as_of'])) {
        $lq = $live['quotes'][$symbol];
        $payload['quote']['price'] = isset($lq['price']) ? $lq['price'] : $payload['quote']['price'];
        if (isset($lq['previous_close'])) $payload['quote']['previousClose'] = $lq['previous_close'];
        if (isset($lq['change'])) $payload['quote']['change'] = $lq['change'];
        if (isset($lq['change_pct'])) $payload['quote']['changePct'] = $lq['change_pct'];
        if (isset($lq['day_high'])) $payload['quote']['dayHigh'] = $lq['day_high'];
        if (isset($lq['day_low'])) $payload['quote']['dayLow'] = $lq['day_low'];
        if (isset($lq['week52_high'])) $payload['quote']['week52High'] = $lq['week52_high'];
        if (isset($lq['week52_low'])) $payload['quote']['week52Low'] = $lq['week52_low'];
        if (!empty($lq['spark']) && is_array($lq['spark'])) $payload['quote']['liveSpark'] = $lq['spark'];
        if (strtotime($live['as_of']) > strtotime($asOf)) $asOf = $live['as_of'];
        $liveMerged = true;
    }
    $mstate = isset($payload['quote']['marketState']) ? strtoupper($payload['quote']['marketState']) : '';
    $open = ($mstate === 'REGULAR');
    $quoteAsOf = !empty($payload['quote']['marketTime']) ? $payload['quote']['marketTime'] : $asOf;
    $meta['snapshotAsOf'] = $snapAsOf;
    $meta['asOf'] = $asOf;
    $meta['quoteAsOf'] = $quoteAsOf;
    $meta['liveMerged'] = $liveMerged;
    $meta['status'] = $open ? ($liveMerged ? 'delayed' : 'eod') : 'eod';
    $meta['statusLabel'] = $open ? ($liveMerged ? 'Delayed ~15 min' : 'Daily snapshot') : 'Market closed · last quote';
    $meta['isDelayed'] = true;
    $meta['stale'] = (time() - (int) strtotime($asOf)) > 36 * 3600;
    $meta['staleHours'] = round((time() - (int) strtotime($asOf)) / 3600, 1);
    $meta['serverMergedAt'] = gmdate('c');
    $payload['meta'] = $meta;
    return $payload;
}

function shmfd_peers($payload) {
    $idx = shmfd_index();
    if (!$idx || empty($payload['meta']) || ($payload['meta']['type'] ?? 'equity') !== 'equity') return array();
    $self = $payload['meta']['symbol'];
    $meta = $payload['meta'];
    $industry = $meta['industry'] ?? null;
    $sector = $meta['sector'] ?? null;
    $pool = array();
    foreach ($idx['items'] as $it) {
        if (($it['type'] ?? '') !== 'equity' || strcasecmp($it['symbol'], $self) === 0) continue;
        $sameInd = $industry && !empty($it['industry']) && strcasecmp($it['industry'], $industry) === 0;
        $sameSec = $sector && !empty($it['sector']) && strcasecmp($it['sector'], $sector) === 0;
        if (!$sameInd && !$sameSec) continue;
        $it['_rank'] = ($sameInd ? 2 : 1);
        $pool[] = $it;
    }
    usort($pool, function ($a, $b) {
        if ($a['_rank'] !== $b['_rank']) return $b['_rank'] - $a['_rank'];
        $ma = isset($a['marketCap']) ? (float) $a['marketCap'] : 0;
        $mb = isset($b['marketCap']) ? (float) $b['marketCap'] : 0;
        return $mb <=> $ma;
    });
    $out = array();
    foreach (array_slice($pool, 0, 6) as $p) {
        $out[] = array(
            'symbol' => $p['symbol'], 'key' => $p['key'] ?? shmfd_key($p['symbol']), 'ticker' => $p['ticker'], 'name' => $p['name'],
            'exchangeLabel' => $p['exchangeLabel'] ?? '', 'price' => $p['price'] ?? null, 'changePct' => $p['changePct'] ?? null,
            'marketCap' => $p['marketCap'] ?? null, 'pe' => $p['pe'] ?? null, 'roe' => $p['roe'] ?? null,
            'evEbitda' => $p['evEbitda'] ?? null, 'priceToBook' => $p['priceToBook'] ?? null,
        );
    }
    return $out;
}

/* ---------- search ---------- */
function shmfd_search_score($it, $q, $tokens) {
    $ticker = strtolower((string) ($it['ticker'] ?? ''));
    $sym = strtolower((string) ($it['symbol'] ?? ''));
    $name = strtolower((string) ($it['name'] ?? ''));
    $isin = strtolower((string) ($it['isin'] ?? ''));
    $sector = strtolower((string) ($it['sector'] ?? ''));
    $industry = strtolower((string) ($it['industry'] ?? ''));
    $aliases = array_map('strtolower', isset($it['aliases']) && is_array($it['aliases']) ? $it['aliases'] : array());
    $all = trim($ticker . ' ' . $name . ' ' . $isin . ' ' . implode(' ', $aliases) . ' ' . $sector . ' ' . $industry);
    $score = 0;
    if ($ticker === $q || $sym === $q) $score = 1200;
    elseif ($isin !== '' && $isin === $q) $score = 980;
    elseif (in_array($q, $aliases, true)) $score = 940;
    elseif (strpos($ticker, $q) === 0) $score = 900 - min(80, strlen($ticker) - strlen($q));
    elseif ($name === $q) $score = 880;
    elseif (preg_match('/(^|\s)' . preg_quote($q, '/') . '/', $name)) $score = 720;
    elseif (strpos($name, $q) !== false) $score = 600;
    elseif ($isin !== '' && strpos($isin, $q) === 0) $score = 560;
    elseif (preg_match('/(^|\s)' . preg_quote($q, '/') . '/', $sector . ' ' . $industry)) $score = 320;
    else {
        $hits = 0;
        foreach ($tokens as $tk) {
            if ($tk === '') continue;
            if (strpos($all, $tk) !== false) $hits++;
        }
        if ($hits === 0) return 0;
        if ($hits < count($tokens)) return 0;
        // all tokens match: prefer ticker/name prefix matches
        $score = 380 + $hits * 20;
        if (strpos($name, $tokens[0]) === 0) $score += 90;
        if (strpos($ticker, $tokens[0]) === 0) $score += 110;
        if (in_array($q, $aliases, true)) $score += 260;
        if (($it['type'] ?? '') === 'index') $score += 80;
    }
    if (($it['type'] ?? 'equity') === 'equity') $score += 25;
    $mc = isset($it['marketCap']) ? (float) $it['marketCap'] : 0;
    if ($mc > 0) $score += min(40, log10($mc) * 1.5);
    return $score;
}
function shmfd_search_result($it, $score = 0) {
    return array(
        'symbol' => $it['symbol'], 'key' => $it['key'] ?? shmfd_key($it['symbol']), 'ticker' => $it['ticker'],
        'name' => $it['name'], 'exchangeLabel' => $it['exchangeLabel'] ?? '', 'exchange' => $it['exchange'] ?? '',
        'isin' => $it['isin'] ?? null, 'type' => $it['type'] ?? 'equity', 'currency' => $it['currency'] ?? '',
        'sector' => $it['sector'] ?? null, 'industry' => $it['industry'] ?? null,
        'price' => $it['price'] ?? null, 'change' => $it['change'] ?? null, 'changePct' => $it['changePct'] ?? null,
        'spark' => $it['spark'] ?? array(), 'marketCap' => $it['marketCap'] ?? null, 'pe' => $it['pe'] ?? null,
        'roe' => $it['roe'] ?? null, 'score' => round($score, 1),
    );
}
function shmfd_rest_search($req) {
    $q = strtolower(trim((string) $req->get_param('q')));
    $q = preg_replace('/\s+/', ' ', $q);
    $limit = max(1, min(30, (int) ($req->get_param('limit') ?: 16)));
    $idx = shmfd_index();
    if (!$idx) return shmfd_err('index_unavailable', 'The company search index could not be loaded. Try again shortly.');
    if ($q === '') {
        $popular = array('RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'ICICIBANK.NS', 'INFY.NS', 'ITC.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'LT.NS', 'AAPL', 'MSFT', 'NVDA', 'GOOGL', '^NSEI', '^BSESN', 'SPY', 'NIFTYBEES.NS');
        $by = array();
        foreach ($idx['items'] as $it) $by[$it['symbol']] = $it;
        $res = array();
        foreach ($popular as $sym) if (isset($by[$sym]) && count($res) < $limit) $res[] = shmfd_search_result($by[$sym], 0);
        if (!$res) {
            $tmp = $idx['items'];
            usort($tmp, function ($a, $b) { return ((float) ($b['marketCap'] ?? 0)) <=> ((float) ($a['marketCap'] ?? 0)); });
            foreach (array_slice($tmp, 0, $limit) as $it) $res[] = shmfd_search_result($it, 0);
        }
        return shmfd_json(array('query' => '', 'asOf' => $idx['asOf'] ?? null, 'count' => count($res), 'results' => $res), 200, 30);
    }
    $tokens = array_values(array_filter(explode(' ', $q), function ($t) { return $t !== ''; }));
    $scored = array();
    foreach ($idx['items'] as $it) {
        $s = shmfd_search_score($it, $q, $tokens);
        if ($s > 0) $scored[] = array($s, $it);
    }
    usort($scored, function ($a, $b) {
        if ($a[0] != $b[0]) return $b[0] <=> $a[0];
        $ma = isset($a[1]['marketCap']) ? (float) $a[1]['marketCap'] : 0;
        $mb = isset($b[1]['marketCap']) ? (float) $b[1]['marketCap'] : 0;
        return $mb <=> $ma;
    });
    $results = array();
    foreach (array_slice($scored, 0, $limit) as $pair) $results[] = shmfd_search_result($pair[1], $pair[0]);
    /* directory supplement: scheduled snapshots rank first; any remaining slots fill from the
       all-symbols directory (SEC/NSE/curated), scored with the same scorer, de-duped by symbol */
    if (count($results) < $limit) {
        $seen = array();
        foreach ($results as $r) $seen[$r['symbol']] = true;
        $extra = array();
        foreach (array('IN', 'BSE', 'GLOBAL', 'WORLD', 'US') as $chunk) {
            foreach (shmfd_directory_chunk($chunk) as $it) {
                if (isset($seen[$it['symbol']])) continue;
                $s = shmfd_search_score($it, $q, $tokens);
                if ($s > 0) $extra[] = array($s, $it);
            }
        }
        usort($extra, function ($a, $b) { return $b[0] <=> $a[0]; });
        foreach (array_slice($extra, 0, $limit - count($results)) as $pair) $results[] = shmfd_search_result($pair[1], $pair[0]);
    }
    return shmfd_json(array('query' => $q, 'asOf' => $idx['asOf'] ?? null, 'count' => count($results), 'results' => $results), 200, 60);
}

/* ---------- Screener.in on-demand statements adapter ---------- */
function shmfd_parse_number($txt) {
    $t = trim(preg_replace('/\s+/', ' ', html_entity_decode((string) $txt, ENT_QUOTES | ENT_HTML5, 'UTF-8')));
    if ($t === '' || $t === '-' || $t === '--' || strcasecmp($t, 'NA') === 0) return null;
    $neg = (strpos($t, '-') === 0 || strpos($t, '−') === 0 || preg_match('/^\(.*\)$/', $t));
    $clean = preg_replace('/[^0-9.\-]/', '', $t);
    if ($clean === '' || $clean === '-' || $clean === '.') return null;
    $n = (float) $clean;
    if ($neg && $n > 0) $n = -$n;
    return round($n, 4);
}
function shmfd_clean_text($t) {
    $t = str_replace(array("\xC2\xA0", "\xE2\x80\x8B", "\xE2\x80\x93", "\xE2\x80\x94"), array(' ', '', '-', '-'), (string) $t);
    return trim(preg_replace('/\s+/', ' ', $t));
}
function shmfd_parse_table($node) {
    $xp = new DOMXPath($node->ownerDocument);
    $ths = $xp->query('.//thead//th', $node);
    $periods = array();
    foreach ($ths as $i => $th) {
        if ($i === 0) continue;
        $periods[] = shmfd_clean_text($th->textContent);
    }
    $rows = array();
    $trs = $xp->query('.//tbody/tr', $node);
    foreach ($trs as $tr) {
        $tds = $xp->query('./td', $tr);
        if ($tds->length < 2) continue;
        $label = shmfd_clean_text($tds->item(0)->textContent);
        $label = preg_replace('/\s*\+\s*$/', '', $label);
        if ($label === '' || stripos($label, 'Raw PDF') !== false) continue;
        $vals = array();
        $any = false;
        for ($i = 1; $i < $tds->length; $i++) { $v = shmfd_parse_number($tds->item($i)->textContent); if ($v !== null) $any = true; $vals[] = $v; }
        if (!$any) continue;
        $rows[] = array('label' => $label, 'values' => $vals);
    }
    return array('periods' => $periods, 'rows' => $rows);
}
function shmfd_section_table($xpath, $sectionId, $which = 0) {
    $sec = $xpath->query('//section[@id="' . $sectionId . '"]')->item(0);
    if (!$sec) return null;
    $tables = $xpath->query('.//table[contains(@class,"data-table")]', $sec);
    $t = $tables->item($which);
    if (!$t) return null;
    $parsed = shmfd_parse_table($t);
    return (empty($parsed['periods']) || empty($parsed['rows'])) ? null : $parsed;
}
function shmfd_trim_table($table, $maxCols, $maxRows = 20) {
    if (!$table) return null;
    $n = count($table['periods']);
    $start = max(0, $n - $maxCols);
    $periods = array_slice($table['periods'], $start);
    $rows = array();
    foreach (array_slice($table['rows'], 0, $maxRows) as $r) {
        $rows[] = array('label' => $r['label'], 'values' => array_slice($r['values'], $start));
    }
    return array('periods' => $periods, 'rows' => $rows);
}
function shmfd_row($table, $needle) {
    if (!$table) return null;
    foreach ($table['rows'] as $r) {
        if (stripos($r['label'], $needle) !== false) return $r;
    }
    return null;
}
function shmfd_parse_screener_html($html, $url) {
    libxml_use_internal_errors(true);
    $dom = new DOMDocument();
    $ok = $dom->loadHTML('<?xml encoding="utf-8" ?>' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors();
    if (!$ok) return null;
    $xp = new DOMXPath($dom);
    $q = shmfd_trim_table(shmfd_section_table($xp, 'quarters', 0), 8);
    $annual = shmfd_trim_table(shmfd_section_table($xp, 'profit-loss', 0), 7);
    $bs = shmfd_trim_table(shmfd_section_table($xp, 'balance-sheet', 0), 6);
    $cf = shmfd_trim_table(shmfd_section_table($xp, 'cash-flow', 0), 7);
    $ratios = shmfd_trim_table(shmfd_section_table($xp, 'ratios', 0), 7);
    $sh = shmfd_trim_table(shmfd_section_table($xp, 'shareholding', 0), 6);
    if (!$q && !$annual && !$bs && !$sh) return null;
    $roce = null;
    $roceRow = shmfd_row($ratios, 'ROCE');
    if ($roceRow) {
        $vals = array_values(array_filter($roceRow['values'], function ($v) { return $v !== null; }));
        if ($vals) $roce = end($vals);
    }
    $qoq = array();
    if ($sh) {
        foreach ($sh['rows'] as $r) {
            $n = count($r['values']);
            if ($n >= 2 && $r['values'][$n - 1] !== null && $r['values'][$n - 2] !== null) {
                $qoq[$r['label']] = round($r['values'][$n - 1] - $r['values'][$n - 2], 2);
            }
        }
    }
    return array(
        'available' => true, 'url' => $url, 'fetchedAt' => gmdate('c'),
        'source' => 'Screener.in (consolidated company filings, ₹ crore unless marked %)',
        'incomeQuarterly' => $q, 'incomeAnnual' => $annual, 'balanceSheet' => $bs, 'cashFlow' => $cf,
        'ratios' => $ratios, 'shareholding' => $sh, 'shareholdingQoQ' => $qoq, 'roce' => $roce,
    );
}
function shmfd_screener_raw($url) {
    $res = wp_remote_get($url, array(
        'timeout' => 14, 'redirection' => 4,
        'headers' => array('User-Agent' => SHMFD_UA, 'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language' => 'en-IN,en;q=0.9'),
    ));
    if (is_wp_error($res)) return array(0, '');
    return array((int) wp_remote_retrieve_response_code($res), (string) wp_remote_retrieve_body($res));
}
function shmfd_screener($payload) {
    $meta = isset($payload['meta']) ? $payload['meta'] : array();
    $symbol = isset($meta['symbol']) ? $meta['symbol'] : '';
    $type = isset($meta['type']) ? $meta['type'] : 'equity';
    if ($type !== 'equity' || !preg_match('/\.NS$/', $symbol)) return null;
    $ck = 'shmfd_scr2_' . md5($symbol);
    $hit = get_transient($ck);
    if (is_array($hit)) return $hit;
    $failKey = 'shmfd_scrf2_' . md5($symbol);
    if (get_transient($failKey)) return null;
    $ticker = preg_replace('/\.NS$/', '', $symbol);
    $slug = $ticker;
    $tried = array();
    $urls = array();
    $urls[] = 'https://www.screener.in/company/' . rawurlencode($slug) . '/consolidated/';
    $urls[] = 'https://www.screener.in/company/' . rawurlencode($slug) . '/';
    $parsed = null;
    foreach ($urls as $u) {
        $tried[] = $u;
        list($code, $html) = shmfd_screener_raw($u);
        if ($code === 200 && strpos($html, 'id="quarters"') !== false) {
            $parsed = shmfd_parse_screener_html($html, $u);
            if ($parsed) break;
        }
    }
    if (!$parsed) {
        // Renamed tickers (e.g. ZOMATO -> ETERNAL): resolve through Screener's own company search.
        $name = isset($meta['name']) ? $meta['name'] : $ticker;
        foreach (array($name, $ticker) as $term) {
            list($code, $body) = shmfd_http('https://www.screener.in/api/company/search/?q=' . rawurlencode($term), 'application/json', 10);
            if ($code !== 200) continue;
            $arr = json_decode($body, true);
            if (!is_array($arr) || empty($arr[0]['url'])) continue;
            $u = 'https://www.screener.in' . $arr[0]['url'];
            if (in_array($u, $tried, true)) continue;
            list($code2, $html2) = shmfd_screener_raw($u);
            if ($code2 === 200 && strpos($html2, 'id="quarters"') !== false) {
                $parsed = shmfd_parse_screener_html($html2, $u);
                if ($parsed) break;
            }
        }
    }
    if (!$parsed) {
        set_transient($failKey, 1, 600);
        return null;
    }
    set_transient($ck, $parsed, 12 * 3600);
    return $parsed;
}

/* ---------- endpoints ---------- */
/* ---------- on-demand live payload via the quotes Worker (directory symbols only) ---------- */
function shmfd_null_map($keys) { $o = array(); foreach ($keys as $k) $o[$k] = null; return $o; }
function shmfd_worker_chart($sym, $range, $interval) {
    if (get_transient('shmfd_worker_fail')) return null;
    $url = SHMFD_QUOTES_BASE . '/chart/' . rawurlencode($sym) . '?range=' . $range . '&interval=' . $interval;
    list($code, $body) = shmfd_http($url, 'application/json', 10);
    $j = ($code === 200 && $body !== '') ? json_decode($body, true) : null;
    $one = (is_array($j) && isset($j['chart']['result'][0])) ? $j['chart']['result'][0] : null;
    if (!$one || empty($one['timestamp']) || !isset($one['indicators']['quote'][0])) {
        set_transient('shmfd_worker_fail', 1, 600);
        return null;
    }
    $q = $one['indicators']['quote'][0];
    $bars = array();
    foreach ($one['timestamp'] as $i => $ts) {
        $o = $q['open'][$i] ?? null; $c = $q['close'][$i] ?? null;
        if ($o === null || $c === null) continue;
        $bars[] = array((int) $ts, (float) $o, (float) ($q['high'][$i] ?? max($o, $c)), (float) ($q['low'][$i] ?? min($o, $c)), (float) $c, (int) ($q['volume'][$i] ?? 0));
    }
    if (!$bars) { set_transient('shmfd_worker_fail', 1, 600); return null; }
    return array('meta' => isset($one['meta']) && is_array($one['meta']) ? $one['meta'] : array(), 'bars' => $bars);
}
function shmfd_round_bar($b) {
    $r = function ($v) { $v = (float) $v; return round($v, abs($v) < 10 ? 4 : 2); };
    return array($b[0], $r($b[1]), $r($b[2]), $r($b[3]), $r($b[4]), (int) $b[5]);
}
function shmfd_ondemand($sym) {
    $tkey = 'shmfd_od_' . md5($sym);
    $hit = get_transient($tkey);
    if (is_array($hit)) return $hit;
    $dir = shmfd_directory_find($sym);
    if (!$dir) return null;
    $daily = shmfd_worker_chart($sym, '1y', '1d');
    if (!$daily) return null;
    $monthly = shmfd_worker_chart($sym, 'max', '1mo');
    $intra = shmfd_worker_chart($sym, '1d', '5m');
    $d = $daily['bars'];
    $m = $monthly ? $monthly['bars'] : array();
    $intraBars = $intra ? $intra['bars'] : array();
    $slice = function ($bars, $n) { return $n >= count($bars) ? $bars : array_slice($bars, -$n); };
    $map = function ($bars) { return array_map('shmfd_round_bar', $bars); };
    $wmap = array();
    foreach ($d as $b) {
        $dow = (int) gmdate('N', $b[0]) - 1;
        $ws = $b[0] - $dow * 86400;
        if (!isset($wmap[$ws])) { $wmap[$ws] = array($b[0], $b[1], $b[2], $b[3], $b[4], $b[5]); }
        else { $w = $wmap[$ws]; $w[2] = max($w[2], $b[2]); $w[3] = min($w[3], $b[3]); $w[4] = $b[4]; $w[5] += $b[5]; $wmap[$ws] = $w; }
    }
    $weekly = array_values($wmap);
    $ranges = array(
        '1D' => $map(count($intraBars) >= 2 ? $intraBars : $slice($d, 2)),
        '5D' => $map($slice($d, 6)),
        '1M' => $map($slice($d, 23)),
        '6M' => $map($slice($d, 127)),
        'YTD' => $map(array_values(array_filter($d, function ($b) { return (int) gmdate('Y', $b[0]) === (int) gmdate('Y'); }))),
        '1Y' => $map($slice($d, 253)),
        '5Y' => $map($weekly),
        'MAX' => $map(count($m) >= 2 ? $m : $weekly),
    );
    $meta = $daily['meta'];
    $last = $d[count($d) - 1];
    $prev = count($d) > 1 ? $d[count($d) - 2][4] : (isset($meta['chartPreviousClose']) ? (float) $meta['chartPreviousClose'] : null);
    $price = isset($meta['regularMarketPrice']) ? (float) $meta['regularMarketPrice'] : (float) $last[4];
    $change = ($prev !== null) ? round($price - $prev, 4) : null;
    $now = gmdate('c');
    $curSym = isset($meta['currencySymbol']) ? $meta['currencySymbol'] : ($dir['currency'] === 'INR' ? '₹' : ($dir['currency'] === 'USD' ? '$' : ''));
    $payload = array(
        'meta' => array(
            'symbol' => $dir['symbol'], 'key' => shmfd_key($dir['symbol']), 'ticker' => $dir['ticker'],
            'name' => isset($meta['longName']) ? $meta['longName'] : (isset($meta['shortName']) ? $meta['shortName'] : $dir['name']),
            'shortName' => isset($meta['shortName']) ? $meta['shortName'] : $dir['name'],
            'exchange' => $dir['exchange'], 'exchangeLabel' => $dir['exchangeLabel'], 'isin' => null,
            'type' => $dir['type'], 'currency' => isset($meta['currency']) ? $meta['currency'] : $dir['currency'],
            'currencySymbol' => $curSym, 'sector' => null, 'industry' => null, 'website' => null,
            'employees' => null, 'country' => null, 'city' => null, 'region' => null,
            'asOf' => $now, 'source' => 'Yahoo Finance (live chart data via SaralHelp quotes proxy)',
            'liveFetch' => true, 'isDelayed' => true, 'delayMinutes' => null,
            'marketState' => isset($meta['marketState']) ? $meta['marketState'] : null,
            'quoteAsOf' => isset($meta['regularMarketTime']) ? gmdate('c', (int) $meta['regularMarketTime']) : $now,
            'generatedAt' => $now,
        ),
        'quote' => array(
            'price' => $price, 'change' => $change,
            'changePct' => ($change !== null && $prev) ? round($change / $prev * 100, 4) : null,
            'previousClose' => $prev, 'open' => (float) $last[1],
            'dayHigh' => (float) $last[2], 'dayLow' => (float) $last[3],
            'week52High' => isset($meta['fiftyTwoWeekHigh']) ? (float) $meta['fiftyTwoWeekHigh'] : null,
            'week52Low' => isset($meta['fiftyTwoWeekLow']) ? (float) $meta['fiftyTwoWeekLow'] : null,
            'volume' => (int) $last[5], 'avgVolume' => null, 'fiftyDayAvg' => null, 'twoHundredDayAvg' => null,
            'beta' => null, 'marketCap' => null,
            'marketState' => isset($meta['marketState']) ? $meta['marketState'] : null,
            'marketTime' => isset($meta['regularMarketTime']) ? gmdate('c', (int) $meta['regularMarketTime']) : $now,
            'currency' => isset($meta['currency']) ? $meta['currency'] : $dir['currency'],
            'exchangeName' => isset($meta['exchangeName']) ? $meta['exchangeName'] : $dir['exchange'],
            'delayedBy' => null,
        ),
        'valuation' => shmfd_null_map(array('peTrailing', 'peForward', 'pegRatio', 'priceToBook', 'evToEbitda', 'evToRevenue', 'priceToSales', 'marketCap', 'enterpriseValue', 'epsTrailing', 'epsForward', 'bookValue')),
        'profitability' => shmfd_null_map(array('roe', 'roa', 'grossMargin', 'operatingMargin', 'profitMargin', 'ebitdaMargin', 'revenueGrowth', 'earningsGrowth', 'earningsQuarterlyGrowth', 'revenuePerShare', 'totalRevenue', 'netIncome', 'grossProfits')),
        'health' => shmfd_null_map(array('debtToEquity', 'currentRatio', 'quickRatio', 'totalCash', 'totalDebt', 'netDebt', 'freeCashflow', 'operatingCashflow', 'capexDerived', 'totalCashPerShare')),
        'dividend' => shmfd_null_map(array('dividendRate', 'dividendYield', 'payoutRatio', 'fiveYearAvgDividendYield', 'lastDividendValue', 'lastDividendDate', 'exDividendDate', 'trailingAnnualDividendRate')),
        'ownership' => shmfd_null_map(array('insidersPct', 'institutionsPct', 'institutionsFloatPct', 'institutionsCount', 'publicDerivedPct')),
        'analyst' => array('recommendationKey' => null, 'recommendationMean' => null, 'numberOfAnalysts' => null, 'targetLow' => null, 'targetMean' => null, 'targetHigh' => null, 'trend' => array('strongBuy' => null, 'buy' => null, 'hold' => null, 'sell' => null, 'strongSell' => null)),
        'earnings' => array('quarterly' => array(), 'annual' => array(), 'history' => array(), 'trend' => array()),
        'calendar' => array('nextEarningsDate' => null, 'isEarningsDateEstimate' => false, 'exDividendDate' => null),
        'profile' => array('summary' => null, 'sector' => null, 'industry' => null, 'website' => null, 'employees' => null, 'country' => null, 'city' => null),
        'chart' => array('prevClose' => $prev, 'lastBar' => shmfd_round_bar($last), 'ranges' => $ranges),
    );
    set_transient($tkey, $payload, 300);
    return $payload;
}
function shmfd_rest_overview($req) {
    $sym = shmfd_resolve_symbol($req->get_param('symbol'));
    if ($sym === '') return shmfd_err('bad_symbol', 'Enter a valid ticker symbol.', 400);
    $payload = shmfd_company($sym);
    if (!$payload) $payload = shmfd_ondemand($sym);
    if (!$payload) return shmfd_err('company_unavailable', 'No fundamentals snapshot found for ' . $sym . '. Try another company or retry shortly.', 404);
    $live = shmfd_live();
    $payload = shmfd_decorate_meta($payload, $live);
    $scr = shmfd_screener($payload);
    if ($scr) {
        $payload['screener'] = array(
            'available' => true, 'url' => $scr['url'], 'fetchedAt' => $scr['fetchedAt'], 'source' => $scr['source'],
            'roce' => $scr['roce'], 'shareholding' => $scr['shareholding'], 'shareholdingQoQ' => $scr['shareholdingQoQ'],
        );
        $payload['meta']['sources'] = array('Yahoo Finance' => 'quote, valuation, chart', 'Screener.in' => 'ROCE, shareholding pattern');
    } else {
        $payload['screener'] = array('available' => false);
        $payload['meta']['sources'] = array('Yahoo Finance' => 'quote, valuation, chart');
    }
    $payload['peers'] = shmfd_peers($payload);
    $idx = shmfd_index();
    $ctx = array();
    if ($idx && !empty($payload['meta']['symbol']) && preg_match('/\.NS$/', $payload['meta']['symbol'])) {
        foreach ($idx['items'] as $it) {
            if (($it['symbol'] ?? '') === '^INDIAVIX') { $ctx['indiaVix'] = array('value' => $it['price'] ?? null, 'changePct' => $it['changePct'] ?? null, 'asOf' => $idx['asOf'] ?? null); break; }
        }
    }
    $payload['marketContext'] = $ctx;
    return shmfd_json($payload, 200, 60);
}
function shmfd_rest_statements($req) {
    $sym = shmfd_resolve_symbol($req->get_param('symbol'));
    if ($sym === '') return shmfd_err('bad_symbol', 'Enter a valid ticker symbol.', 400);
    $payload = shmfd_company($sym);
    if (!$payload) $payload = shmfd_ondemand($sym);
    if (!$payload) return shmfd_err('company_unavailable', 'No fundamentals snapshot found for ' . $sym . '.', 404);
    $live = shmfd_live();
    $payload = shmfd_decorate_meta($payload, $live);
    $scr = shmfd_screener($payload);
    $meta = $payload['meta'];
    $earn = isset($payload['earnings']) ? $payload['earnings'] : array();
    $out = array(
        'meta' => array(
            'symbol' => $meta['symbol'], 'name' => $meta['name'], 'ticker' => $meta['ticker'], 'type' => $meta['type'],
            'exchangeLabel' => $meta['exchangeLabel'], 'currency' => $meta['currency'], 'asOf' => $meta['asOf'],
            'snapshotAsOf' => $meta['snapshotAsOf'], 'status' => $meta['status'], 'statusLabel' => $meta['statusLabel'],
            'isDelayed' => true, 'stale' => $meta['stale'], 'staleHours' => $meta['staleHours'], 'sources' => $meta['sources'] ?? array(),
        ),
        'source' => (!empty($payload['meta']['liveFetch']) ? 'Yahoo Finance live chart data' : 'Yahoo Finance snapshot') . ($scr ? ' + Screener.in filings' : ''),
        'screener' => $scr ? $scr : array('available' => false, 'reason' => 'Filings feed unavailable for this symbol right now.'),
        'income' => array(
            'source' => 'Yahoo Finance', 'currency' => $meta['currency'],
            'quarterly' => isset($earn['quarterly']) ? $earn['quarterly'] : array(),
            'annual' => isset($earn['annual']) ? $earn['annual'] : array(),
            'note' => 'Revenue, net income and net margin as reported to Yahoo Finance. Operating profit, expenses and EPS history come from the Screener.in filings adapter when available.',
        ),
        'cashFlow' => array(
            'source' => 'Yahoo Finance', 'operatingCashflow' => $payload['health']['operatingCashflow'] ?? null,
            'capexDerived' => $payload['health']['capexDerived'] ?? null, 'freeCashflow' => $payload['health']['freeCashflow'] ?? null,
            'note' => 'Trailing operating cash flow and free cash flow from Yahoo Finance. CapEx is derived as operating cash flow minus free cash flow.',
        ),
        'balance' => array(
            'source' => 'Yahoo Finance', 'totalCash' => $payload['health']['totalCash'] ?? null, 'totalDebt' => $payload['health']['totalDebt'] ?? null,
            'netDebt' => $payload['health']['netDebt'] ?? null, 'debtToEquity' => $payload['health']['debtToEquity'] ?? null,
            'currentRatio' => $payload['health']['currentRatio'] ?? null, 'quickRatio' => $payload['health']['quickRatio'] ?? null,
            'note' => 'Debt, cash and liquidity ratios from Yahoo Finance. Full balance-sheet line items come from Screener.in when available.',
        ),
        'ratios' => array(
            'source' => 'Yahoo Finance', 'valuation' => $payload['valuation'] ?? array(), 'profitability' => $payload['profitability'] ?? array(),
            'health' => $payload['health'] ?? array(), 'dividend' => $payload['dividend'] ?? array(),
        ),
        'ownership' => $payload['ownership'] ?? array(),
        'earnings' => array('history' => $earn['history'] ?? array(), 'trend' => $earn['trend'] ?? array()),
        'calendar' => $payload['calendar'] ?? array(),
        'filings' => array(
            'earningsHistory' => $earn['history'] ?? array(),
            'nextEarnings' => $payload['calendar']['nextEarningsDate'] ?? null,
            'isEstimate' => !empty($payload['calendar']['isEarningsDateEstimate']),
            'exDividendDate' => $payload['calendar']['exDividendDate'] ?? null,
        ),
    );
    return shmfd_json($out, 200, 300);
}
