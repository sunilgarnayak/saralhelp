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

/* Stored article HTML is already complete semantic markup. wpautop (the_content priority 10) wrapped
 * bare inline spans inside .sha-toc__head in stray <p> tags and injected <br /> around the JSON-LD
 * script, so skip it for ported posts (removed on wp, before any the_content filter can run). */
function saralhelp_art_skip_wpautop($post_id) {
    $content = (string) get_post_field('post_content', (int) $post_id);
    if (strpos($content, 'sh-article-art') !== false) {
        remove_filter('the_content', 'wpautop', 10);
    }
}
add_action('wp', function () {
    if (is_singular('post')) {
        saralhelp_art_skip_wpautop(get_queried_object_id());
    }
});
// REST post responses apply the_content before the wp action; drop wpautop for /wp/v2/posts/<id> too.
add_action('parse_request', function ($wp) {
    if (!empty($wp->query_vars['rest_route']) && preg_match('#^/wp/v2/posts/(\d+)#', $wp->query_vars['rest_route'], $m)) {
        saralhelp_art_skip_wpautop((int) $m[1]);
    }
}, 9);

/* Ported posts render their own hero + h1 + byline; drop the theme's duplicate blocks at the source. */
add_filter('render_block', function ($block_content, $block) {
    if (!is_singular('post') || !in_array($block['blockName'] ?? '', array('core/post-title', 'core/post-featured-image', 'core/post-date', 'core/post-terms'), true)) {
        return $block_content;
    }
    $content = (string) get_post_field('post_content', get_queried_object_id());
    return strpos($content, 'sh-article-art') !== false ? '' : $block_content;
}, 10, 2);

/* Owner round 2 (D-072): content normalisation for ported posts, after wpautop (priority 20).
 * (a) a hero figure stored before <article> (old backfill-heroes prepend) rendered outside the skin's
 *     scoped styles - move it to the first .sha-grid slot; (b) drop any stored footer.sha-meta strip;
 *     (c) split the short-answer paragraph's first sentence into the serif lede span. */
function saralhelp_split_lead($html) {
    if (strpos($html, 'sha-lead__') !== false) {
        return $html;
    }
    $abbr = array('mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'no', 'rs', 'sh', 'gen', 'col', 'lt', 'gov', 'min', 'max', 'inc', 'ltd', 'co', 'corp', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'etc', 'approx', 'dept', 'dist', 'est', 'fig', 'vol', 'eg', 'ie', 'u.s', 'u.k', 'u.n', 'u.s.a', 'a.i', 'b.j.p', 't.m.c');
    if (!preg_match_all('/([.!?])(?=\s|$)/u', $html, $mm, PREG_OFFSET_CAPTURE)) {
        return $html;
    }
    foreach ($mm[0] as $hit) {
        $pos = $hit[1];
        $before = substr($html, 0, $pos);
        if (preg_match('/([A-Za-z0-9.]+)$/', $before, $tm)) {
            $tok = strtolower($tm[1]);
            // skip abbreviations (U.S., Dr., Rs. ...) and single-letter initials (A., J.)
            if (in_array($tok, $abbr, true) || preg_match('/^([a-z]\.)*[a-z]$/', $tok)) {
                continue;
            }
        }
        $rest = ltrim(substr($html, $pos + 1));
        if ($rest === '') {
            return $html;
        }
        return '<span class="sha-lead__lead">' . substr($html, 0, $pos + 1) . '</span><span class="sha-lead__rest">' . $rest . '</span>';
    }
    return $html;
}

add_filter('the_content', function ($content) {
    if (!is_singular('post') || strpos($content, 'sh-article-art') === false) {
        return $content;
    }
    if (preg_match('#(<figure class="sha-hero"[^>]*>.*?</figure>)\s*(?=<article\b[^>]*\bsh-article-art\b)#s', $content, $m, PREG_OFFSET_CAPTURE)) {
        $figure = $m[1][0];
        $content = substr($content, 0, $m[0][1]) . substr($content, $m[0][1] + strlen($m[0][0]));
        $open = '<div class="sha-grid">';
        $pos = strpos($content, $open);
        if ($pos !== false && strpos($content, 'sha-hero') === false) {
            $content = substr($content, 0, $pos + strlen($open)) . $figure . substr($content, $pos + strlen($open));
        }
    }
    $content = preg_replace('#<footer class="sha-meta">.*?</footer>#s', '', $content);
    $content = preg_replace_callback('#(<p class="sha-lead">)(.*?)(</p>)#s', function ($m) {
        return $m[1] . saralhelp_split_lead($m[2]) . $m[3];
    }, $content);
    return $content;
}, 20);

add_action('wp_enqueue_scripts', function () {
    if (!is_singular('post')) {
        return;
    }
    $content = (string) get_post_field('post_content', get_queried_object_id());
    if (strpos($content, 'sh-article-art') === false) {
        return;
    }
    $cssV = '38'; // v38: hero slab outer shadows removed (true glass rim/sheen only, no drop shadow); v37: glass hero back on the post template (post .sha-hero slab matches section mastheads); v36: single premium white #FCFCFA page background; v35: UPSC BITS dialog restyled on Fluent 2 tokens
    wp_enqueue_style('sh-article-skin', 'https://saralhelp.com/media/site/article.v' . $cssV . '.css', array(), null);
    wp_enqueue_script('sh-article-skin', 'https://saralhelp.com/media/site/article.v8.js', array(), null, true);
    add_filter('wp_script_attributes', function ($attr) {
        if (isset($attr['id']) && $attr['id'] === 'sh-article-skin-js') {
            $attr['defer'] = true;
        }
        return $attr;
    });
}, 20);
