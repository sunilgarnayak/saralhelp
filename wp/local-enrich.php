<?php
/**
 * Plugin Name: SaralHelp Local Enrichment Queue
 * Description: On-demand queue for public-record lookups of MLA/MP cards (attendance, local-area fund,
 *              convictions, public email/phone). The frontend POSTs a representative id when a card is
 *              searched; the GitHub Action worker (tools/reps/enrich-worker.mjs) drains the queue with
 *              NVIDIA NIM, verifies every value against a fetched source page, and publishes the stored
 *              results to R2. Nothing is fabricated here — this endpoint only queues ids.
 * Routes: GET/POST /wp-json/local/v1/enrich-queue
 */

if (!defined('ABSPATH')) {
    exit;
}

const SLLN_OPTION = 'saralhelp_local_enrich_queue';
const SLLN_MAX_QUEUE = 600;

function slln_queue_get()
{
    $q = get_option(SLLN_OPTION, array());
    return is_array($q) ? $q : array();
}

function slln_routes()
{
    register_rest_route('local/v1', '/enrich-queue', array(
        array(
            'methods' => 'GET',
            'permission_callback' => '__return_true',
            'callback' => 'slln_queue_list',
        ),
        array(
            'methods' => 'POST',
            'permission_callback' => '__return_true',
            'callback' => 'slln_queue_add',
        ),
    ));
}
add_action('rest_api_init', 'slln_routes');

function slln_queue_list()
{
    $q = slln_queue_get();
    return rest_ensure_response(array(
        'count' => count($q),
        'queue' => array_slice(array_values($q), -300),
    ));
}

function slln_queue_add($request)
{
    $id = sanitize_text_field((string) $request->get_param('id'));
    if (!preg_match('/^(mla|mp)-[a-z0-9-]{2,80}$/i', $id)) {
        return new WP_Error('bad_id', 'Invalid representative id', array('status' => 400));
    }
    $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '0.0.0.0';
    $rl_key = 'slln_rl_' . md5($ip);
    $hits = (int) get_transient($rl_key);
    if ($hits >= 40) {
        return new WP_Error('rate_limited', 'Too many lookups queued from this address', array('status' => 429));
    }
    set_transient($rl_key, $hits + 1, HOUR_IN_SECONDS);

    $q = slln_queue_get();
    if (isset($q[$id])) {
        return rest_ensure_response(array('queued' => false, 'id' => $id, 'count' => count($q)));
    }
    $q[$id] = array(
        'id' => $id,
        'house' => sanitize_text_field((string) $request->get_param('house')),
        'name' => sanitize_text_field((string) $request->get_param('name')),
        'constituency' => sanitize_text_field((string) $request->get_param('constituency')),
        'state' => sanitize_text_field((string) $request->get_param('state')),
        'at' => gmdate('c'),
    );
    if (count($q) > SLLN_MAX_QUEUE) {
        $q = array_slice($q, -SLLN_MAX_QUEUE, null, true);
    }
    update_option(SLLN_OPTION, $q, false);
    return rest_ensure_response(array('queued' => true, 'id' => $id, 'count' => count($q)));
}
