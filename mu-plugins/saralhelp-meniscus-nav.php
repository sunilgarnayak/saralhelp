<?php
/**
 * SaralHelp sky header (owner, 2026-12-30: "You work on all the pages except the landing
 * page" — this session deploys the 6-desk liquid glass menu + sky toggle + glass footer
 * card on the frontend pages, replacing the Meniscus nav style; owner directive noted in
 * .ai/COORDINATION.md). Enqueues the versioned sky-header assets on every frontend page;
 * the JS waits for liquid-glass.js's fill of #shPrimaryNav, then mounts the six-desk pill
 * between .v1-left and .v1-actions and swaps the [data-sh-theme] button for the sky
 * toggle. WPCode snippet #29 is intentionally untouched. Rollback: change the refs below
 * back to meniscus-nav.v2.css/.js (both asset families stay on R2).
 */
add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style('sh-sky-header', 'https://saralhelp.com/media/site/meniscus-nav.v2.css', array(), null);
    wp_enqueue_script('sh-sky-header', 'https://saralhelp.com/media/site/meniscus-nav.v2.js', array(), null, true);
    add_filter('wp_script_attributes', function ($attr) {
        if (isset($attr['id']) && $attr['id'] === 'sh-sky-header-js') {
            $attr['defer'] = true;
        }
        return $attr;
    });
});
