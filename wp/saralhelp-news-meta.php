<?php
/**
 * SaralHelp news rewrite meta: _sh_card + _sh_upsc (JSON strings) exposed via REST.
 * Written by agent/publish + agent/editorial through the posts REST API;
 * read by wp/news-rewrite.js (card means/points block, UPSC BITS widget).
 * Owner: liquid-glass session (AI newsroom config, 2026-12-19).
 * Rollback: delete wp-content/mu-plugins/saralhelp-news-meta.php on the server.
 */
add_action('init', function () {
    foreach (array('_sh_card', '_sh_upsc') as $meta_key) {
        register_post_meta('post', $meta_key, array(
            'type' => 'string',
            'single' => true,
            'show_in_rest' => true,
            'auth_callback' => function ($allowed, $key, $post_id) {
                return current_user_can('edit_post', $post_id);
            },
        ));
    }
});

/** Theme tokens for the news rewrite layer (wp/news-rewrite.css maps --f-* onto the site's --sh-*).
 * The rewrite css was updated in place (immutable R2 cache), so visitors with the old cached copy
 * never receive its --f-* definitions; print them here so every user gets theme-aware widget colors.
 * Remove once snippet #29 points at a version-bumped news-rewrite css that carries this block. */
add_action('wp_head', function () {
    echo '<style id="sh-news-theme">:root{--f-ui:inherit;--f-accent:var(--sh-accent,#0b5c8a);--f-accent-soft:color-mix(in srgb,var(--sh-accent,#0b5c8a) 10%,transparent);--f-ink:var(--sh-ink,#1b1f23);--f-ink2:color-mix(in srgb,var(--sh-ink,#1b1f23) 78%,var(--sh-bg,#f6f5f2));--f-muted:color-mix(in srgb,var(--sh-ink,#1b1f23) 58%,var(--sh-bg,#f6f5f2));--f-card:color-mix(in srgb,var(--sh-ink,#1b1f23) 4%,var(--sh-bg,#f6f5f2));--f-line:color-mix(in srgb,var(--sh-ink,#1b1f23) 11%,transparent);--f-line2:color-mix(in srgb,var(--sh-ink,#1b1f23) 17%,transparent);}</style>' . "\n";
    // Means point icons on feed cards: gradient check-box adapted from Uiverse.io by hatim_6360
    // - https://uiverse.io/hatim_6360/serious-wolverine-26 - MIT License,
    // Copyright (c) hatim_6360 (Hatim Fatih). Owner chose the site accent tokens instead of the
    // snippet's purple/pink; always-checked look, white check, 12deg tilt; the snippet's hover glow
    // maps onto the rail's existing is-hot state. Scoped to .shf-means* only; remove when the feed
    // session folds this into a versioned news-feed.css.
    echo '<style id="sh-news-means-icons">'
        . '.shf-means .shf-mrail-base{stroke:color-mix(in srgb,var(--sh-accent,#0b5c8a) 30%,transparent)}'
        . '.shf-means .shf-mrail-hot{stroke:var(--sh-accent,#0b5c8a)}'
        . 'html[data-theme="dark"] .shf-means .shf-mrail-hot{stroke:var(--sh-accent,#6aa9d1)}'
        . '.shf-mnode{background:transparent;border-color:transparent}'
        . '.shf-mnode svg{display:none}'
        . '.shf-mnode::before{content:\'\';width:22px;height:22px;border-radius:6px;transform:rotate(12deg);'
        . 'background:url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%273%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpolyline points=%2720 6 9 17 4 12%27/%3E%3C/svg%3E\') center/13px 13px no-repeat,'
        . 'linear-gradient(135deg,var(--sh-accent,#0b5c8a),color-mix(in srgb,var(--sh-accent,#0b5c8a) 58%,#fff))}'
        . 'html[data-theme="dark"] .shf-mnode::before{background:url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%273%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpolyline points=%2720 6 9 17 4 12%27/%3E%3C/svg%3E\') center/13px 13px no-repeat,'
        . 'linear-gradient(135deg,var(--sh-accent,#6aa9d1),color-mix(in srgb,var(--sh-accent,#6aa9d1) 55%,#0a1822))}'
        . '.shf-mnode.is-hot{background:transparent;border-color:transparent;box-shadow:0 0 14px color-mix(in srgb,var(--sh-accent,#0b5c8a) 45%,transparent)}'
        . '</style>' . "\n";
}, 120);

/** Fluent Glass article visuals (wp/news-visuals.v1.css on R2): animated charts, glass
 * takeaway/impact/FAQ blocks on singular posts. Enqueued here (mu-plugin = this file's proven
 * deploy path) instead of WPCode #29 to avoid a shared-snippet bump. Bump the URL version with
 * the R2 key on every css change (R2 is immutable). Rollback: delete this enqueue block. */
add_action('wp_enqueue_scripts', function () {
    if (!is_singular('post')) return;
    // v4 = legacy sh-* content blocks (old-template posts); v5 = D-066 plain treatment for the
    // sha-template blocks the template also styles (sh-viz / sh-faq-item). v5 last => wins ties.
    // Retire v4 once every post is re-rendered to the sha template.
    wp_enqueue_style('sh-news-visuals', 'https://saralhelp.com/media/site/news-visuals.v4.css', array(), null);
    wp_enqueue_style('sh-news-visuals-v5', 'https://saralhelp.com/media/site/news-visuals.v5.css', array('sh-news-visuals'), null);
}, 20);
