<?php
/**
 * SaralHelp OG/Twitter meta for singular posts — single-post pages shipped no
 * og:image (nor any og:/twitter: meta; no SEO plugin installed).
 * Owner: takeover session (2026-12-20).
 * Rollback: delete wp-content/mu-plugins/saralhelp-og-image.php on the server.
 */
add_action('wp_head', function () {
    if (!is_singular('post')) {
        return;
    }
    $id = get_queried_object_id();
    $title = get_the_title($id);
    $url = get_permalink($id);
    $desc = has_excerpt($id)
        ? get_the_excerpt($id)
        : wp_trim_words(wp_strip_all_tags(get_post_field('post_content', $id)), 32);
    $published = get_post_time('c', true, $id);
    $modified = get_post_modified_time('c', true, $id);

    echo "\n<!-- SaralHelp OG (mu-plugin saralhelp-og-image.php) -->\n";
    echo '<meta property="og:type" content="article">' . "\n";
    echo '<meta property="og:site_name" content="' . esc_attr(get_bloginfo('name')) . '">' . "\n";
    echo '<meta property="og:title" content="' . esc_attr($title) . '">' . "\n";
    echo '<meta property="og:description" content="' . esc_attr($desc) . '">' . "\n";
    echo '<meta property="og:url" content="' . esc_url($url) . '">' . "\n";
    echo '<meta property="og:locale" content="' . esc_attr(get_locale()) . '">' . "\n";
    echo '<meta property="article:published_time" content="' . esc_attr($published) . '">' . "\n";
    echo '<meta property="article:modified_time" content="' . esc_attr($modified) . '">' . "\n";

    $img = get_the_post_thumbnail_url($id, 'large');
    if ($img) {
        echo '<meta property="og:image" content="' . esc_url($img) . '">' . "\n";
        $src = wp_get_attachment_image_src(get_post_thumbnail_id($id), 'large');
        if ($src) {
            echo '<meta property="og:image:width" content="' . esc_attr($src[1]) . '">' . "\n";
            echo '<meta property="og:image:height" content="' . esc_attr($src[2]) . '">' . "\n";
        }
        echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
    }
}, 2);
