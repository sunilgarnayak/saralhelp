<?php
/**
 * Plugin Name: SaralHelp - Celebrity spotlight feed
 * Description: Same-origin endpoint for the celebrity coverflow band in the news feed:
 *              /wp-json/saralhelp/v1/celebrity?region=india|intl. Serves the latest celebrity
 *              stories (categories `celebrity` = India, `global-celebrity` = International) with
 *              their person-matched featured image and photo credit line. Stories live ONLY in
 *              those categories, so they never enter the regular entertainment/culture card grids.
 *              10-minute transient cache; honest empty result when a category has no posts.
 *              Also enqueues the band's front-end assets (R2-hosted, self-contained).
 * Publish-time contract (set by the newsroom desk or seed scripts):
 *              meta _sh_celeb_names  = "Primary Name, Secondary Name" (primary first - its photo is the featured image)
 *              meta _sh_img_credit   = "Photo: Artist / License / via Wikimedia Commons"
 *              meta _sh_celeb_source = source publication name.
 */

if (!defined('ABSPATH')) exit;

define('SHX_CELEB_TTL', 10 * MINUTE_IN_SECONDS);
define('SHX_CELEB_LIMIT', 8);

/** region => category slug. */
function shx_celeb_cats() {
    return array('india' => 'celebrity', 'intl' => 'global-celebrity');
}

/** Register the publish-time meta contract so the newsroom desk can set it over REST too. */
add_action('init', 'shx_celeb_register_meta');
function shx_celeb_register_meta() {
    foreach (array(
        '_sh_celeb_names'   => 'Canonical person names, primary first (comma-separated)',
        '_sh_img_credit'    => 'Featured-image credit line (photo attribution)',
        '_sh_celeb_source'  => 'Source publication name for the story',
    ) as $key => $desc) {
        register_post_meta('post', $key, array(
            'type'          => 'string',
            'single'        => true,
            'show_in_rest'  => true,
            'description'   => $desc,
            'auth_callback' => function ($allowed, $key, $post_id) {
                return current_user_can('edit_post', $post_id);
            },
        ));
    }
}

/** Latest celebrity posts for one region, shaped for the coverflow band. */
function shx_celeb_items($region) {
    // get_cat_ID() matches by NAME, not slug - use an explicit slug lookup instead.
    $term = get_term_by('slug', shx_celeb_cats()[$region], 'category');
    if (!$term || is_wp_error($term)) return array();
    $cat_id = (int) $term->term_id;

    $q = new WP_Query(array(
        'category__in'        => array($cat_id),
        'post_status'         => 'publish',
        'posts_per_page'      => SHX_CELEB_LIMIT,
        'orderby'             => 'date',
        'order'               => 'DESC',
        'no_found_rows'       => true,
        'ignore_sticky_posts' => true,
    ));

    $items = array();
    while ($q->have_posts()) {
        $q->the_post();
        $img = '';
        $thumb_id = get_post_thumbnail_id();
        if ($thumb_id) {
            $src = wp_get_attachment_image_src($thumb_id, 'large');
            if ($src) $img = $src[0];
        }
        $names = get_post_meta(get_the_ID(), '_sh_celeb_names', true);
        $items[] = array(
            'id'      => get_the_ID(),
            'link'    => get_permalink(),
            'title'   => html_entity_decode(get_the_title(), ENT_QUOTES),
            'excerpt' => wp_strip_all_tags(get_the_excerpt()),
            'date'    => get_the_date(DATE_W3C),
            'image'   => $img,
            'credit'  => (string) get_post_meta(get_the_ID(), '_sh_img_credit', true),
            'names'   => $names ? array_map('trim', explode(',', $names)) : array(),
            'source'  => (string) get_post_meta(get_the_ID(), '_sh_celeb_source', true),
        );
    }
    wp_reset_postdata();
    return $items;
}

add_action('rest_api_init', 'shx_celeb_route');
function shx_celeb_route() {
    register_rest_route('saralhelp/v1', '/celebrity', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'args'                => array(
            'region' => array(
                'required'          => true,
                'validate_callback' => function ($v) {
                    return is_string($v) && isset(shx_celeb_cats()[strtolower($v)]);
                },
            ),
        ),
        'callback' => function (WP_REST_Request $req) {
            $region = strtolower((string) $req['region']);
            $key = 'shx_celeb_' . $region;
            $hit = get_transient($key);
            if (!is_array($hit)) {
                $items = shx_celeb_items($region);
                if ($items) set_transient($key, array('region' => $region, 'items' => $items), SHX_CELEB_TTL);
                $hit = array('region' => $region, 'items' => $items);
            }
            $res = rest_ensure_response($hit);
            $res->header('Cache-Control', 'public, max-age=120, s-maxage=600');
            return $res;
        },
    ));
}

/** Front-end assets for the celebrity band. Self-contained: never touches WPCode snippet #29. */
add_action('wp_enqueue_scripts', 'shx_celeb_assets');
function shx_celeb_assets() {
    wp_enqueue_style('sh-celebrity', 'https://saralhelp.com/media/site/celebrity-flow.v4.css', array(), null);
    wp_enqueue_script('sh-celebrity', 'https://saralhelp.com/media/site/celebrity-flow.v5.js', array(), null, true);
}
