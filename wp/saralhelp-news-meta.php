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
}, 120);
