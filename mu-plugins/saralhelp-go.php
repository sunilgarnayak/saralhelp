<?php
/**
 * Plugin Name: SaralHelp Go Gateway
 * Description: /go/<slug> - a same-origin hop to the official railway service, so no third-party
 *              domain appears on the page and the click stays ours. Allowlist only: an unknown slug
 *              is a 404, never a redirect, so this cannot become an open redirect.
 */
if (!defined('ABSPATH')) exit;

add_action('init', function () {    $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if (!is_string($path) || !preg_match('#^/go/([a-z0-9-]+)/?$#', $path, $m)) return;

    $targets = array(
        'syscan'        => 'https://www.operations.irctc.co.in/syscan',
        'railmadad'     => 'https://railmadad.indianrailways.gov.in',
        'ecatering'     => 'https://www.ecatering.irctc.co.in',
        'retiring-room' => 'https://rr.irctc.co.in/#/home',
    );
    $slug = $m[1];

    header('X-Robots-Tag: noindex, nofollow');
    header('Referrer-Policy: no-referrer');

    if (!isset($targets[$slug])) {
        status_header(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Unknown service.';
        exit;
    }

    header('Cache-Control: no-store, max-age=0');
    wp_redirect($targets[$slug], 302);
    exit;
}, 1);

// the gateway is a hop, not a page - keep crawlers out of it too
add_filter('robots_txt', function ($output) {
    return str_replace("Disallow: /wp-admin/\n", "Disallow: /go/\nDisallow: /wp-admin/\n", $output);
}, 20);
