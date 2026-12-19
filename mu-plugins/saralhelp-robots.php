<?php
// SaralHelp: noindex the pillar replicas until each gets unique content (owner decision 2026-12-20, T-SR-1).
// /news/ (page 15) stays indexable and canonical; replicas: 17 finance, 18 schemes, 19 education.
add_action( 'wp_head', function () {
    if ( is_page( array( 17, 18, 19 ) ) ) {
        echo '<meta name="robots" content="noindex, follow" />' . "\n";
    }
}, 1 );

