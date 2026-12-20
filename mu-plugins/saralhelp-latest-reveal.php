<?php
/**
 * SaralHelp "Latest news" reveal strip (D-096).
 * Replaces the comments block (core/comments) on ported articles (posts carrying .sh-article-art) with a
 * six-story image reveal slider built from live published posts (newest first, excluding the current post).
 * Server-rendered (cached 15 min via transient), CSS-only expand on hover/focus, no JS.
 * Assets: /media/site/latest-reveal.v1.css on R2 (immutable, new key per bump). Rollback: delete this file.
 */

function saralhelp_latest_reveal_items() {
    $items = get_transient('saralhelp_latest_reveal_items');
    if (is_array($items)) {
        return $items;
    }
    $q = new WP_Query(array(
        'post_type' => 'post',
        'post_status' => 'publish',
        'posts_per_page' => 8,
        'ignore_sticky_posts' => true,
        'no_found_rows' => true,
        'meta_query' => array(array('key' => '_thumbnail_id', 'compare' => 'EXISTS')),
    ));
    $items = array();
    foreach ($q->posts as $p) {
        $img = get_the_post_thumbnail_url($p, 'large');
        if (!$img) {
            continue;
        }
        $cats = get_the_category($p->ID);
        $title = wp_strip_all_tags(get_the_title($p));
        $alt = trim((string) get_post_meta(get_post_thumbnail_id($p), '_wp_attachment_image_alt', true));
        $ex = $p->post_excerpt !== '' ? $p->post_excerpt : strip_shortcodes($p->post_content);
        $ex = html_entity_decode(wp_strip_all_tags($ex), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $items[] = array(
            'id' => $p->ID,
            'url' => get_permalink($p),
            'title' => $title,
            'img' => $img,
            'alt' => $alt !== '' ? $alt : $title,
            'cat' => $cats ? $cats[0]->name : '',
            'iso' => get_post_time('c', true, $p),
            'date' => get_the_date('j M Y', $p),
            'ex' => wp_trim_words($ex, 24, '…'),
        );
    }
    set_transient('saralhelp_latest_reveal_items', $items, 15 * MINUTE_IN_SECONDS);
    return $items;
}

function saralhelp_latest_reveal_html() {
    $current = get_queried_object_id();
    $items = array();
    foreach (saralhelp_latest_reveal_items() as $it) {
        if ((int) $it['id'] !== (int) $current) {
            $items[] = $it;
        }
        if (count($items) === 6) {
            break;
        }
    }
    if (!$items) {
        return '';
    }
    $html = '<section class="sh-latest alignfull" aria-labelledby="sh-latest-h">';
    $html .= '<div class="sh-latest__head"><h2 class="sh-latest__h" id="sh-latest-h">Latest news</h2><a class="sh-latest__all" href="' . esc_url(home_url('/news/')) . '">All news <span aria-hidden="true">&#8594;</span></a></div>';
    $html .= '<div class="sh-latest__strip">';
    foreach ($items as $it) {
        $html .= '<article class="sh-latest__item"><a class="sh-latest__link" href="' . esc_url($it['url']) . '">';
        $html .= '<img class="sh-latest__img" src="' . esc_url($it['img']) . '" alt="' . esc_attr($it['alt']) . '" loading="lazy" decoding="async">';
        $html .= '<span class="sh-latest__scrim" aria-hidden="true"></span>';
        $html .= '<span class="sh-latest__v" aria-hidden="true">' . esc_html($it['title']) . '</span>';
        $html .= '<div class="sh-latest__body">';
        $html .= '<div class="sh-latest__meta"><span class="sh-latest__cat">' . esc_html($it['cat']) . '</span><time class="sh-latest__date" datetime="' . esc_attr($it['iso']) . '">' . esc_html($it['date']) . '</time></div>';
        $html .= '<h3 class="sh-latest__title">' . esc_html($it['title']) . '</h3>';
        $html .= '<span class="sh-latest__ex">' . esc_html($it['ex']) . '</span>';
        $html .= '<span class="sh-latest__more" aria-hidden="true">Read story <span aria-hidden="true">&#8594;</span></span>';
        $html .= '</div></a></article>';
    }
    $html .= '</div></section>';
    return $html;
}

add_filter('render_block', function ($block_content, $block) {
    if (is_singular('post') && isset($block['blockName']) && $block['blockName'] === 'core/comments') {
        $content = (string) get_post_field('post_content', get_queried_object_id());
        if (strpos($content, 'sh-article-art') !== false) {
            return saralhelp_latest_reveal_html();
        }
    }
    return $block_content;
}, 10, 2);

add_action('wp_enqueue_scripts', function () {
    if (!is_singular('post')) {
        return;
    }
    $content = (string) get_post_field('post_content', get_queried_object_id());
    if (strpos($content, 'sh-article-art') === false) {
        return;
    }
    wp_enqueue_style('sh-latest-reveal', 'https://saralhelp.com/media/site/latest-reveal.v1.css', array(), null);
}, 21);
