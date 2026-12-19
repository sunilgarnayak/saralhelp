<?php
/**
 * Plugin Name: SaralHelp - Edge-cache public REST reads
 * Description: Lets Cloudflare edge-cache the public REST GET endpoints the news feed
 *              paints from (/wp-json/wp/v2/posts, /categories, /pages). WordPress normally
 *              sends `no-cache` on every REST response, which pins first paint to the origin
 *              (7-13s). This mu-plugin replaces that header with a 5-minute shared TTL for
 *              those paths only. 5 minutes was chosen as the balance the owner approved
 *              (2026-12-20) between fresh-enough post lists on a news site and a real origin
 *              offload: published/unpublished changes can lag the edge by at most ~5 minutes,
 *              and stale-while-revalidate=60 keeps reads instant while the edge refreshes.
 *              Logged-in users ALWAYS bypass the shared cache: the header is only sent when
 *              no user is logged in, so their responses keep WordPress's default no-cache.
 *              Everything else (users, media, settings, custom endpoints) is untouched.
 * Scope: T-NF-12, owner-approved 2026-12-20.
 */

if (!defined('ABSPATH')) exit;

add_filter('rest_pre_serve_request', 'shx_rest_edge_cache');
function shx_rest_edge_cache($served) {
    // HEAD is included because it is served as a GET (curl -I verification) and CF treats it as a GET variant.
    if (!in_array($_SERVER['REQUEST_METHOD'], array('GET', 'HEAD'), true)) return $served;
    if (is_user_logged_in()) return $served;
    if (!preg_match('#/wp-json/wp/v2/(posts|categories|pages)(/|\?|$)#', $_SERVER['REQUEST_URI'])) return $served;

    header('Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=60');
    return $served;
}
