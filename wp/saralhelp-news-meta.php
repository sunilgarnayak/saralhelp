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
