<?php
/**
 * Plugin Name: SaralHelp - Horoscope reading and daily guidance
 * Description: Same-origin endpoint for the daily horoscope widget. The upstream API does not send
 *              CORS headers reliably, so the browser talks to this site instead; one upstream
 *              request per sign per three hours. The day's "what to do" guidance is written once
 *              per sign per date from that sign's real reading by a language model, validated and
 *              cached; with no key or no valid answer the field is simply absent. Nothing is
 *              invented here: if the source fails, the endpoint fails, and the widget says so.
 */

if (!defined('ABSPATH')) exit;

function shx_hw_signs() {
    return array('aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces');
}

/** The day's reading for one sign, cached for three hours. Null when the source has no answer. */
function shx_hw_reading($sign) {
    $key = 'shx_hw2_' . $sign;
    $hit = get_transient($key);
    if (is_array($hit) && !empty($hit['horoscope'])) {
        return $hit;
    }

    $url = add_query_arg(
        array('sign' => $sign, 'day' => 'TODAY'),
        'https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily'
    );
    $res = wp_remote_get($url, array('timeout' => 8, 'headers' => array('Accept' => 'application/json')));
    if (is_wp_error($res) || 200 !== (int) wp_remote_retrieve_response_code($res)) {
        return null;
    }

    $j    = json_decode(wp_remote_retrieve_body($res), true);
    $text = isset($j['data']['horoscope']) ? trim((string) $j['data']['horoscope']) : '';
    if ('' === $text) {
        return null;
    }

    $out = array(
        'sign'      => $sign,
        'date'      => isset($j['data']['date']) ? (string) $j['data']['date'] : gmdate('Y-m-d'),
        'period'    => 'daily',
        'horoscope' => $text,
        'updated'   => time(),
    );
    set_transient($key, $out, 3 * HOUR_IN_SECONDS);
    return $out;
}

/** Keep one model answer only if it carries the six areas with usable one-line guidance. */
function shx_hw_clean_guide($raw) {
    $areas = array('work', 'money', 'people', 'home', 'health', 'travel');
    $out   = array();
    foreach ($areas as $a) {
        if (!isset($raw[$a]) || !is_array($raw[$a])) continue;
        $do   = isset($raw[$a]['do']) ? trim(wp_strip_all_tags((string) $raw[$a]['do'])) : '';
        $skip = isset($raw[$a]['skip']) ? trim(wp_strip_all_tags((string) $raw[$a]['skip'])) : '';
        if ('' === $do || strlen($do) > 220) continue;
        if (strlen($skip) > 220) $skip = '';
        $out[$a] = array('do' => $do, 'skip' => $skip);
    }
    return count($out) >= 4 ? $out : null;
}

/**
 * The day's guidance for one sign, written once per sign per date from that sign's own reading and
 * cached for the rest of the day. Null when no key is configured or no model gave a usable answer.
 */
function shx_hw_guide($sign, $reading) {
    if (!defined('SHX_NVIDIA_KEYS') || !is_array(SHX_NVIDIA_KEYS) || !SHX_NVIDIA_KEYS) return null;

    $date = isset($reading['date']) ? (string) $reading['date'] : gmdate('Y-m-d');
    $key  = 'shx_hwg_' . $sign . '_' . str_replace('-', '', $date);
    $hit  = get_transient($key);
    if (is_array($hit) && !empty($hit['work'])) return $hit;

    $system = 'You are a horoscope editor. You write short, practical guidance for one zodiac sign '
        . 'for one day, using only the reading you are given. Rules: plain English; one sentence per '
        . 'item, at most 110 characters; start with a verb; concrete and everyday; never invent '
        . 'events, dates, numbers, names, diagnoses, medical advice, investment advice or promises; '
        . 'no mention of stars, planets or predictions inside the sentences themselves. Reply with '
        . 'one JSON object and nothing else, with exactly these keys: work, money, people, home, '
        . 'health, travel. Each value is an object with "do" (one action for that area of the day) '
        . 'and "skip" (one thing to hold back on that day).';

    $user = "Sign: {$sign}\nDate: {$date}\nReading: {$reading['horoscope']}\n\n"
        . 'Return the JSON object now.';

    $attempts = 0;
    $models = array(
        'nvidia/nemotron-3.5-lightning-30b-a3b',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
        'nvidia/nemotron-3-ultra-550b-a55b',
    );

    foreach ($models as $model) {
        foreach (SHX_NVIDIA_KEYS as $api_key) {
            if (++$attempts > 8) return null;   // bounded: a request never waits on the whole pool
            $res = wp_remote_post('https://integrate.api.nvidia.com/v1/chat/completions', array(
                'timeout' => 22,
                'headers' => array(
                    'Authorization' => 'Bearer ' . $api_key,
                    'Content-Type'  => 'application/json',
                    'Accept'        => 'application/json',
                ),
                'body'    => wp_json_encode(array(
                    'model'                 => $model,
                    'temperature'           => 0.4,
                    'max_tokens'            => 800,
                    'chat_template_kwargs'  => array('thinking' => false),
                    'messages'              => array(
                        array('role' => 'system', 'content' => $system),
                        array('role' => 'user', 'content' => $user),
                    ),
                )),
            ));
            if (is_wp_error($res)) {
                continue;
            }
            $code = (int) wp_remote_retrieve_response_code($res);
            if (401 === $code || 403 === $code) {
                continue;   // dead key in the pool: try the next one
            }
            if (200 !== $code) {
                break;      // the model itself refused: move to the next model
            }

            $j    = json_decode(wp_remote_retrieve_body($res), true);
            $body = isset($j['choices'][0]['message']['content']) ? (string) $j['choices'][0]['message']['content'] : '';
            $body = trim(preg_replace('/^```(?:json)?|```$/m', '', $body));
            if ('' === $body) {
                break;
            }

            $decoded = json_decode($body, true);
            if (!is_array($decoded) && preg_match('/\{.*\}/s', $body, $m)) {
                $decoded = json_decode($m[0], true);
            }
            $clean = is_array($decoded) ? shx_hw_clean_guide($decoded) : null;
            if ($clean) {
                set_transient($key, $clean, 20 * HOUR_IN_SECONDS);
                return $clean;
            }
            break;
        }
    }
    return null;
}

add_action('rest_api_init', function () {
    register_rest_route('saralhelp/v1', '/horoscope', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'args'                => array(
            'sign' => array('required' => true),
        ),
        'callback'            => function ($req) {
            $sign = strtolower(sanitize_text_field((string) $req->get_param('sign')));
            if (!in_array($sign, shx_hw_signs(), true)) {
                return new WP_Error('bad_sign', 'Unknown sign', array('status' => 400));
            }

            $data = shx_hw_reading($sign);
            if (!$data) {
                return new WP_Error('upstream', 'Reading source unavailable', array('status' => 502));
            }

            // The guidance is written by a model and can take a while, so it is its own request:
            // the widget paints the reading at once and fills the guidance in when it lands.
            $part = strtolower(sanitize_text_field((string) $req->get_param('part')));
            if ('guide' === $part) {
                $res = rest_ensure_response(array('data' => array(
                    'sign'  => $sign,
                    'date'  => $data['date'],
                    'guide' => shx_hw_guide($sign, $data),
                )));
            } else {
                $res = rest_ensure_response(array('data' => $data));
            }
            $res->header('Cache-Control', 'no-store, max-age=0');
            return $res;
        },
    ));
});
