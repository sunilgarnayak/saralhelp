<?php
/**
 * Plugin Name: SaralHelp Local Widgets Prices
 * Description: City fuel prices for the Local page widgets (GET /wp-json/local/v1/prices?city=).
 *              Reads the dated goodreturns.in city price pages at most once every 6 hours per city,
 *              keeps the last good numbers when a page fails, and caches each city separately.
 */

if (!defined('ABSPATH')) {
    exit;
}

const SLLP_TTL = 6 * HOUR_IN_SECONDS;
const SLLP_FUELS = array('petrol', 'diesel', 'cng', 'lpg');

function sllp_slug($city)
{
    $c = strtolower(trim(wp_strip_all_tags((string) $city)));
    $c = preg_replace('/\b(district|city|town|rural|urban|tehsil|taluk)\b/', ' ', $c);
    $c = preg_replace('/[^a-z0-9]+/', '-', $c);
    $c = trim($c, '-');
    $aliases = array(
        'delhi' => 'new-delhi',
        'bangalore' => 'bengaluru',
        'bombay' => 'mumbai',
        'madras' => 'chennai',
        'calcutta' => 'kolkata',
        'gurgaon' => 'gurugram',
        'allahabad' => 'prayagraj',
        'faizabad' => 'ayodhya',
    );
    if (isset($aliases[$c])) {
        return $aliases[$c];
    }
    return $c;
}

function sllp_path($slug)
{
    return WP_CONTENT_DIR . '/local-prices/' . $slug . '.json';
}

function sllp_read($slug)
{
    $path = sllp_path($slug);
    if (!is_readable($path)) {
        return null;
    }
    $json = json_decode(file_get_contents($path), true);
    return is_array($json) ? $json : null;
}

function sllp_parse($html, $fuel)
{
    $pattern = in_array($fuel, array('lpg', 'cng'), true)
        ? '/' . strtoupper($fuel) . ' Price in [^"]*?Rs\.?\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i'
        : '/Price is Rs\.?\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i';
    if (!preg_match($pattern, $html, $m)) {
        return null;
    }
    return (float) str_replace(',', '', $m[1]);
}

/** A real city page carries the city name in its title; unknown slugs fall back to the generic India page. */
function sllp_title_ok($html, $slug)
{
    if (!preg_match('/<title>([^<]+)/i', $html, $m)) {
        return false;
    }
    $title = strtolower(trim(preg_replace('/[^a-z0-9]+/i', ' ', $m[1])));
    $want = trim(str_replace('-', ' ', strtolower($slug)));
    $aliases = array('trivandrum' => 'thiruvananthapuram');
    if (isset($aliases[$slug]) && strpos($title, $aliases[$slug]) !== false) {
        return true;
    }
    return $want !== '' && strpos($title, $want) !== false;
}

/** Fuel rates are tracked per state through one reference city page each (state VAT effect). */
function sllp_states()
{
    return array(
        'andhra pradesh' => array('Andhra Pradesh', 'Vijayawada', 'vijayawada'),
        'arunachal pradesh' => array('Arunachal Pradesh', 'Itanagar', 'itanagar'),
        'assam' => array('Assam', 'Guwahati', 'guwahati'),
        'bihar' => array('Bihar', 'Patna', 'patna'),
        'chhattisgarh' => array('Chhattisgarh', 'Raipur', 'raipur'),
        'goa' => array('Goa', 'Panjim', 'panjim'),
        'gujarat' => array('Gujarat', 'Gandhinagar', 'gandhinagar'),
        'haryana' => array('Haryana', 'Faridabad', 'faridabad'),
        'himachal pradesh' => array('Himachal Pradesh', 'Shimla', 'shimla'),
        'jharkhand' => array('Jharkhand', 'Ranchi', 'ranchi'),
        'karnataka' => array('Karnataka', 'Bengaluru', 'bangalore'),
        'kerala' => array('Kerala', 'Thiruvananthapuram', 'trivandrum'),
        'madhya pradesh' => array('Madhya Pradesh', 'Bhopal', 'bhopal'),
        'maharashtra' => array('Maharashtra', 'Mumbai', 'mumbai'),
        'manipur' => array('Manipur', 'Imphal', 'imphal'),
        'meghalaya' => array('Meghalaya', 'Shillong', 'shillong'),
        'mizoram' => array('Mizoram', 'Aizawl', 'aizawl'),
        'nagaland' => array('Nagaland', 'Kohima', 'kohima'),
        'odisha' => array('Odisha', 'Bhubaneswar', 'bhubaneswar'),
        'orissa' => array('Odisha', 'Bhubaneswar', 'bhubaneswar'),
        'punjab' => array('Punjab', 'Ludhiana', 'ludhiana'),
        'rajasthan' => array('Rajasthan', 'Jaipur', 'jaipur'),
        'sikkim' => array('Sikkim', 'Gangtok', 'gangtok'),
        'tamil nadu' => array('Tamil Nadu', 'Chennai', 'chennai'),
        'telangana' => array('Telangana', 'Hyderabad', 'hyderabad'),
        'tripura' => array('Tripura', 'Agartala', 'agartala'),
        'uttar pradesh' => array('Uttar Pradesh', 'Lucknow', 'lucknow'),
        'uttarakhand' => array('Uttarakhand', 'Dehradun', 'dehradun'),
        'uttaranchal' => array('Uttarakhand', 'Dehradun', 'dehradun'),
        'west bengal' => array('West Bengal', 'Kolkata', 'kolkata'),
        'delhi' => array('Delhi', 'New Delhi', 'new-delhi'),
        'delhi nct' => array('Delhi', 'New Delhi', 'new-delhi'),
        'nct of delhi' => array('Delhi', 'New Delhi', 'new-delhi'),
        'jammu and kashmir' => array('Jammu & Kashmir', 'Srinagar', 'srinagar'),
        'jammu kashmir' => array('Jammu & Kashmir', 'Srinagar', 'srinagar'),
        'jammu & kashmir' => array('Jammu & Kashmir', 'Srinagar', 'srinagar'),
        'ladakh' => array('Ladakh', 'Leh', 'leh'),
        'chandigarh' => array('Chandigarh', 'Chandigarh', 'chandigarh'),
        'puducherry' => array('Puducherry', 'Pondicherry', 'pondicherry'),
        'pondicherry' => array('Puducherry', 'Pondicherry', 'pondicherry'),
        'andaman and nicobar islands' => array('Andaman & Nicobar Islands', 'Port Blair', 'port-blair'),
        'andaman nicobar islands' => array('Andaman & Nicobar Islands', 'Port Blair', 'port-blair'),
        'dadra and nagar haveli and daman and diu' => array('Dadra & Nagar Haveli and Daman & Diu', 'Silvassa', 'silvassa'),
        'lakshadweep' => array('Lakshadweep', 'Lakshadweep', 'lakshadweep'),
    );
}

function sllp_norm_state($s)
{
    $s = strtolower(trim(preg_replace('/[^a-z0-9]+/i', ' ', (string) $s)));
    return trim($s);
}

function sllp_prev($html)
{
    if (!preg_match_all('/<td>([A-Za-z]+ \d{1,2}, \d{4})<\/td>\s*<td>(?:&#x20b9;|₹|Rs\.?)\s*([0-9]+(?:\.[0-9]+)?)<\/td>/i', $html, $ms, PREG_SET_ORDER)) {
        return null;
    }
    $tz = new DateTimeZone('Asia/Kolkata');
    $today = (int) (new DateTimeImmutable('now', $tz))->format('Ymd');
    foreach ($ms as $m) {
        $d = DateTimeImmutable::createFromFormat('F j, Y', trim($m[1]), $tz);
        if ($d && (int) $d->format('Ymd') < $today) {
            return (float) $m[2];
        }
    }
    return null;
}

function sllp_fetch_page($slug, $fuel)
{
    $res = wp_remote_get(
        'https://www.goodreturns.in/' . $fuel . '-price-in-' . $slug . '.html',
        array(
            'timeout'     => 8,
            'redirection' => 3,
            'user-agent'  => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        )
    );
    if (is_wp_error($res) || 200 !== (int) wp_remote_retrieve_response_code($res)) {
        return '';
    }
    $body = (string) wp_remote_retrieve_body($res);
    return sllp_title_ok($body, $slug) ? $body : '';
}

function sllp_refresh($city, $slug)
{
    $current = sllp_read($slug);
    $previous = isset($current['data']) && is_array($current['data']) ? $current['data'] : array();

    $tz = new DateTimeZone('Asia/Kolkata');
    $today_ist = (new DateTimeImmutable('now', $tz))->format('Y-m-d');
    $prev_day = isset($current['prev_day']) && is_array($current['prev_day']) ? $current['prev_day'] : array();
    if (empty($current['day']) || $current['day'] !== $today_ist) {
        $prev_day = array();
        foreach (SLLP_FUELS as $fuel) {
            if (isset($previous[$fuel]) && is_numeric($previous[$fuel])) {
                $prev_day[$fuel] = (float) $previous[$fuel];
            }
        }
    }

    $slugs = array($slug);
    $head = explode('-', $slug)[0];
    if ($head !== $slug && strlen($head) >= 4 && $slug !== 'new-delhi') {
        $slugs[] = $head;
    }

    $data = array('delta' => array());
    $found = false;
    foreach (SLLP_FUELS as $fuel) {
        $value = null;
        $prev = null;
        foreach ($slugs as $try) {
            $body = sllp_fetch_page($try, $fuel);
            if ($body === '') {
                continue;
            }
            $value = sllp_parse($body, $fuel);
            if (null !== $value) {
                if (in_array($fuel, array('petrol', 'diesel'), true)) {
                    $prev = sllp_prev($body);
                }
                break;
            }
        }
        if (null === $value && isset($previous[$fuel]) && is_numeric($previous[$fuel])) {
            $value = (float) $previous[$fuel];
        }
        if (null === $prev && isset($prev_day[$fuel]) && is_numeric($prev_day[$fuel])) {
            $prev = (float) $prev_day[$fuel];
        }
        if (null !== $value) {
            $found = true;
        }
        $data[$fuel] = $value;
        if (null !== $value && null !== $prev) {
            $data['delta'][$fuel] = round($value - $prev, 2);
        }
    }
    if (!$found) {
        return null;
    }

    $payload = array(
        'city'       => $city,
        'slug'       => $slug,
        'updated_at' => gmdate('c'),
        'day'        => $today_ist,
        'prev_day'   => $prev_day,
        'source'     => 'goodreturns.in city fuel price pages',
        'data'       => $data,
    );
    $path = sllp_path($slug);
    $dir = dirname($path);
    if (is_writable($dir) || wp_mkdir_p($dir)) {
        $tmp = $path . '.tmp';
        if (false !== file_put_contents($tmp, wp_json_encode($payload)) && rename($tmp, $path)) {
            return $payload;
        }
    }
    return $payload;
}

function sllp_endpoint($request)
{
    $stateRaw = trim(sanitize_text_field((string) $request->get_param('state')));
    $cityRaw = trim(sanitize_text_field((string) $request->get_param('city')));
    $label = '';
    $refCity = '';
    $slug = '';

    if ($stateRaw !== '') {
        $states = sllp_states();
        $key = sllp_norm_state($stateRaw);
        if (isset($states[$key])) {
            $label = $states[$key][0];
            $refCity = $states[$key][1];
            $slug = $states[$key][2];
        }
    }
    if ($slug === '') {
        $city = $cityRaw !== '' ? $cityRaw : $stateRaw;
        if ($city === '') {
            return new WP_Error('sllp_city', 'A state or city name is required.', array('status' => 400));
        }
        $slug = sllp_slug($city);
        $label = $city;
        $refCity = $city;
    }
    if (!preg_match('/^[a-z0-9-]{2,40}$/', $slug)) {
        return new WP_Error('sllp_city', 'Place name not recognised.', array('status' => 400));
    }

    $current = sllp_read($slug);
    $stale = !$current || empty($current['updated_at']) || (time() - strtotime($current['updated_at'])) >= SLLP_TTL;
    if ($stale && !get_transient('sllp_lock_' . $slug)) {
        set_transient('sllp_lock_' . $slug, 1, 120);
        $fresh = sllp_refresh($refCity, $slug);
        delete_transient('sllp_lock_' . $slug);
        if ($fresh) {
            $current = $fresh;
        }
    }
    if (!$current || empty($current['data'])) {
        return new WP_Error('sllp_unavailable', 'No fuel prices listed for this place.', array('status' => 404));
    }
    $current['city'] = $label;
    $current['state'] = $stateRaw !== '' ? $label : '';
    $current['ref_city'] = $refCity;
    $response = rest_ensure_response($current);
    $response->header('Cache-Control', 'public, max-age=300');
    $response->header('X-LiteSpeed-Cache-Control', 'no-cache');
    return $response;
}

/* ---------- Gold & silver (same pattern: goodreturns city pages, 6h cache, last-good kept) ---------- */
function sllb_path($slug)
{
    return WP_CONTENT_DIR . '/bullion/' . $slug . '.json';
}

function sllb_read($slug)
{
    $path = sllb_path($slug);
    if (!is_readable($path)) {
        return null;
    }
    $json = json_decode(file_get_contents($path), true);
    return is_array($json) ? $json : null;
}

function sllb_text($html)
{
    $t = wp_strip_all_tags((string) $html);
    $t = html_entity_decode($t, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    return trim(preg_replace('/\s+/', ' ', $t));
}

function sllb_parse_gold($html)
{
    $t = sllb_text($html);
    $pos = strpos($t, 'Today Gold Price Per Gram');
    if ($pos === false) {
        return null;
    }
    $seg = substr($t, $pos, 400);
    if (!preg_match('/24K\s*22K\s*18K\s*1\s*₹\s*([\d,]+)\s*\(\s*([+-]?[\d,]+)\s*\)\s*₹\s*([\d,]+)\s*\(\s*([+-]?[\d,]+)\s*\)/', $seg, $m)) {
        return null;
    }
    $num = function ($s) { return (float) str_replace(',', '', $s); };
    return array(
        'gold24' => $num($m[1]), 'gold24_delta' => $num($m[2]),
        'gold22' => $num($m[3]), 'gold22_delta' => $num($m[4]),
    );
}

function sllb_parse_silver($html)
{
    $t = sllb_text($html);
    $pos = strpos($t, 'Today Silver Price Per Gram');
    if ($pos === false) {
        return null;
    }
    $seg = substr($t, $pos, 300);
    if (!preg_match('/1\s*₹\s*([\d,]+)\s*₹\s*([\d,]+)/', $seg, $m)) {
        return null;
    }
    $today = (float) str_replace(',', '', $m[1]);
    $yest = (float) str_replace(',', '', $m[2]);
    return array('silver' => $today, 'silver_delta' => round($today - $yest, 2));
}

function sllb_fetch($kind, $slugs)
{
    /* gold/silver pages use slightly different city slugs than fuel pages for a few metros
       (Delhi gold lives at /gold-rates/delhi.html, fuel at price-in-new-delhi) — try variants */
    foreach ((array) $slugs as $slug) {
        $res = wp_remote_get(
            'https://www.goodreturns.in/' . $kind . '-rates/' . $slug . '.html',
            array(
                'timeout'     => 8,
                'redirection' => 3,
                'user-agent'  => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
            )
        );
        if (is_wp_error($res) || 200 !== (int) wp_remote_retrieve_response_code($res)) {
            continue;
        }
        $body = (string) wp_remote_retrieve_body($res);
        if (sllp_title_ok($body, $slug)) {
            return $body;
        }
    }
    return '';
}

function sllb_slug_variants($slug)
{
    $out = array($slug);
    $aliases = array(
        'new-delhi' => 'delhi',
        'trivandrum' => 'thiruvananthapuram',
        'bangalore' => 'bengaluru',
    );
    if (isset($aliases[$slug])) {
        $out[] = $aliases[$slug];
    }
    return $out;
}

function sllb_refresh($city, $slug)
{
    $current = sllb_read($slug);
    $previous = isset($current['data']) && is_array($current['data']) ? $current['data'] : array();
    $data = array();
    $goldBody = sllb_fetch('gold', sllb_slug_variants($slug));
    if ($goldBody !== '') {
        $g = sllb_parse_gold($goldBody);
        if ($g) {
            $data = array_merge($data, $g);
        }
    }
    $silverBody = sllb_fetch('silver', sllb_slug_variants($slug));
    if ($silverBody !== '') {
        $s = sllb_parse_silver($silverBody);
        if ($s) {
            $data = array_merge($data, $s);
        }
    }
    $found = false;
    foreach (array('gold24', 'gold22', 'gold24_delta', 'gold22_delta', 'silver', 'silver_delta') as $k) {
        if (!isset($data[$k]) && isset($previous[$k]) && is_numeric($previous[$k])) {
            $data[$k] = (float) $previous[$k];
        }
        if (isset($data[$k])) {
            $found = true;
        }
    }
    if (!$found) {
        return null;
    }
    $payload = array(
        'city'       => $city,
        'slug'       => $slug,
        'updated_at' => gmdate('c'),
        'source'     => 'goodreturns.in city gold/silver pages',
        'data'       => $data,
    );
    $path = sllb_path($slug);
    $dir = dirname($path);
    if (is_writable($dir) || wp_mkdir_p($dir)) {
        $tmp = $path . '.tmp';
        if (false !== file_put_contents($tmp, wp_json_encode($payload)) && rename($tmp, $path)) {
            return $payload;
        }
    }
    return $payload;
}

function sllb_endpoint($request)
{
    $stateRaw = trim(sanitize_text_field((string) $request->get_param('state')));
    $cityRaw = trim(sanitize_text_field((string) $request->get_param('city')));
    $label = '';
    $refCity = '';
    $slug = '';

    if ($stateRaw !== '') {
        $states = sllp_states();
        $key = sllp_norm_state($stateRaw);
        if (isset($states[$key])) {
            $label = $states[$key][0];
            $refCity = $states[$key][1];
            $slug = $states[$key][2];
        }
    }
    if ($slug === '') {
        $city = $cityRaw !== '' ? $cityRaw : $stateRaw;
        if ($city === '') {
            return new WP_Error('sllb_city', 'A state or city name is required.', array('status' => 400));
        }
        $slug = sllp_slug($city);
        $label = $city;
        $refCity = $city;
    }
    if (!preg_match('/^[a-z0-9-]{2,40}$/', $slug)) {
        return new WP_Error('sllb_city', 'Place name not recognised.', array('status' => 400));
    }

    $current = sllb_read($slug);
    $stale = !$current || empty($current['updated_at']) || (time() - strtotime($current['updated_at'])) >= SLLP_TTL;
    if ($stale && !get_transient('sllb_lock_' . $slug)) {
        set_transient('sllb_lock_' . $slug, 1, 120);
        $fresh = sllb_refresh($refCity, $slug);
        delete_transient('sllb_lock_' . $slug);
        if ($fresh) {
            $current = $fresh;
        }
    }
    if (!$current || empty($current['data'])) {
        return new WP_Error('sllb_unavailable', 'No gold or silver prices listed for this place.', array('status' => 404));
    }
    $current['city'] = $label;
    $current['state'] = $stateRaw !== '' ? $label : '';
    $current['ref_city'] = $refCity;
    $response = rest_ensure_response($current);
    $response->header('Cache-Control', 'public, max-age=300');
    $response->header('X-LiteSpeed-Cache-Control', 'no-cache');
    return $response;
}

add_action('rest_api_init', function () {
    register_rest_route('local/v1', '/prices', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => 'sllp_endpoint',
    ));
    register_rest_route('local/v1', '/bullion', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => 'sllb_endpoint',
    ));
});
