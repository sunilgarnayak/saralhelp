<?php
/**
 * Plugin Name: SaralHelp Masthead Prices
 * Description: Feeds masthead-widgets.js with petrol, diesel, CNG and LPG rates for the four
 *              widget cities (GET /wp-json/shw/v1/prices). Reads the dated goodreturns.in price
 *              pages at most once every 4 hours, keeps the last good numbers when a page fails.
 */

if (!defined('ABSPATH')) {
    exit;
}

const SHW_PRICES_TTL = 4 * HOUR_IN_SECONDS;
const SHW_PRICES_CITIES = array(
    'Bhubaneswar' => 'bhubaneswar',
    'Delhi'       => 'new-delhi',
    'Mumbai'      => 'mumbai',
    'Kolkata'     => 'kolkata',
);
const SHW_PRICES_FUELS = array('petrol', 'diesel', 'cng', 'lpg');

function shw_prices_path()
{
    return WP_CONTENT_DIR . '/masthead-prices.json';
}

function shw_prices_read()
{
    $path = shw_prices_path();
    if (!is_readable($path)) {
        return null;
    }
    $json = json_decode(file_get_contents($path), true);
    return is_array($json) ? $json : null;
}

/** Pull one rupee figure out of a goodreturns price page. */
function shw_prices_parse($html, $fuel)
{
    $pattern = in_array($fuel, array('lpg', 'cng'), true)
        ? '/' . strtoupper($fuel) . ' Price in [^"]*?Rs\.?\s*([0-9]+(?:\.[0-9]+)?)/i'
        : '/Price is Rs\.?\s*([0-9]+(?:\.[0-9]+)?)/i';
    return preg_match($pattern, $html, $m) ? (float) $m[1] : null;
}

function shw_prices_refresh($force = false)
{
    $current = shw_prices_read();
    if (!$force && $current && !empty($current['updated_at'])) {
        $age = time() - strtotime($current['updated_at']);
        if ($age >= 0 && $age < SHW_PRICES_TTL) {
            return $current;
        }
    }

    $previous = isset($current['data']) && is_array($current['data']) ? $current['data'] : array();
    $data = array();

    foreach (SHW_PRICES_CITIES as $city => $slug) {
        $row = array('delta' => array());
        foreach (SHW_PRICES_FUELS as $fuel) {
            $res = wp_remote_get(
                'https://www.goodreturns.in/' . $fuel . '-price-in-' . $slug . '.html',
                array(
                    'timeout'     => 10,
                    'redirection' => 3,
                    'user-agent'  => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
                )
            );
            $value = null;
            if (!is_wp_error($res) && 200 === (int) wp_remote_retrieve_response_code($res)) {
                $value = shw_prices_parse(wp_remote_retrieve_body($res), $fuel);
            }
            // Keep the last good number rather than blanking a card because one page failed.
            if (null === $value && isset($previous[$city][$fuel]) && is_numeric($previous[$city][$fuel])) {
                $value = (float) $previous[$city][$fuel];
            }
            $row[$fuel] = $value;
            if (null !== $value && isset($previous[$city][$fuel]) && is_numeric($previous[$city][$fuel])) {
                $row['delta'][$fuel] = round($value - (float) $previous[$city][$fuel], 2);
            }
        }
        $data[$city] = $row;
    }

    $payload = array(
        'updated_at' => gmdate('c'),
        'source'     => 'goodreturns.in city fuel price pages',
        'data'       => $data,
    );
    $tmp = shw_prices_path() . '.tmp';
    if (false !== file_put_contents($tmp, wp_json_encode($payload)) && rename($tmp, shw_prices_path())) {
        return $payload;
    }
    return $current;
}

/** GET /wp-json/shw/v1/prices - refreshes when the snapshot is older than the TTL. */
function shw_prices_endpoint()
{
    $current = shw_prices_read();
    $stale = !$current || empty($current['updated_at']) || (time() - strtotime($current['updated_at'])) >= SHW_PRICES_TTL;
    if ($stale && !get_transient('shw_prices_fetching')) {
        // One refresh at a time; everyone else keeps the previous snapshot.
        set_transient('shw_prices_fetching', 1, 120);
        $current = shw_prices_refresh();
        delete_transient('shw_prices_fetching');
    }
    if (!$current) {
        return new WP_Error('shw_prices_unavailable', 'Price feed is empty.', array('status' => 503));
    }
    $response = rest_ensure_response($current);
    $response->header('Cache-Control', 'public, max-age=300');
    return $response;
}

add_action('rest_api_init', function () {
    register_rest_route('shw/v1', '/prices', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => 'shw_prices_endpoint',
    ));
});
