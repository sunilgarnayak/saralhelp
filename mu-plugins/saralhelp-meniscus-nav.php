<?php
/**
 * SaralHelp Meniscus header nav (owner: "set the header menu as this" Meniscus liquid tab
 * bar, 2026-12-29). Enqueues the versioned meniscus assets on every frontend page; the JS
 * swaps liquid-glass.js's label links in #shPrimaryNav for the liquid tab bar. WPCode
 * snippet #29 is intentionally untouched (new mu-plugin + new R2 asset family avoids the
 * snippet bump race). Rollback: delete wp-content/mu-plugins/saralhelp-meniscus-nav.php.
 */
add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style('sh-meniscus-nav', 'https://saralhelp.com/media/site/meniscus-nav.v1.css', array(), null);
    wp_enqueue_script('sh-meniscus-nav', 'https://saralhelp.com/media/site/meniscus-nav.v1.js', array(), null, true);
    add_filter('wp_script_attributes', function ($attr) {
        if (isset($attr['id']) && $attr['id'] === 'sh-meniscus-nav-js') {
            $attr['defer'] = true;
        }
        return $attr;
    });
});
