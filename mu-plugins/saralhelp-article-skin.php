<?php
/**
 * SaralHelp article skin (D "Fluent Cards" port, D-066): enqueues the versioned article skin assets
 * on single posts whose content carries the new .sh-article-art marker, and adds body class sh-art-v2
 * (the skin's hook for hiding the theme's own title/featured-image blocks on ported posts only).
 * Owner: takeover session (2026-12-20). Assets: /media/site/article.vN.* on R2 (immutable, new key per bump).
 * Rollback: delete wp-content/mu-plugins/saralhelp-article-skin.php on the server.
 */
add_filter('body_class', function ($classes) {
    if (is_singular('post')) {
        $content = (string) get_post_field('post_content', get_queried_object_id());
        if (strpos($content, 'sh-article-art') !== false) {
            $classes[] = 'sh-art-v2';
        }
    }
    return $classes;
});

/* Ported posts render their own hero + h1 + byline; drop the theme's duplicate blocks at the source. */
add_filter('render_block', function ($block_content, $block) {
    if (!is_singular('post') || !in_array($block['blockName'] ?? '', array('core/post-title', 'core/post-featured-image', 'core/post-date', 'core/post-terms'), true)) {
        return $block_content;
    }
    $content = (string) get_post_field('post_content', get_queried_object_id());
    return strpos($content, 'sh-article-art') !== false ? '' : $block_content;
}, 10, 2);

add_action('wp_enqueue_scripts', function () {
    if (!is_singular('post')) {
        return;
    }
    $content = (string) get_post_field('post_content', get_queried_object_id());
    if (strpos($content, 'sh-article-art') === false) {
        return;
    }
    $cssV = '9'; // v9: mobile (<=900px) TOC left drawer + related/UPSC after FAQ on mobile
    wp_enqueue_style('sh-article-skin', 'https://saralhelp.com/media/site/article.v' . $cssV . '.css', array(), null);
    wp_enqueue_script('sh-article-skin', 'https://saralhelp.com/media/site/article.v4.js', array(), null, true);
    add_filter('wp_script_attributes', function ($attr) {
        if (isset($attr['id']) && $attr['id'] === 'sh-article-skin-js') {
            $attr['defer'] = true;
        }
        return $attr;
    });
}, 20);
