<?php
/**
 * Plugin Name: SaralHelp - Horoscope reading and daily guidance
 * Description: Same-origin endpoint for the daily horoscope widget. The upstream API does not send
 *              CORS headers reliably, so the browser talks to this site instead; one upstream
 *              request per sign per three hours. The day's brief (a rewrite of the licensed
 *              reading plus six-area do / how / hold back guidance) is written once per sign per
 *              date from that sign's real reading by a language model, validated and cached; with
 *              no key or no valid answer the field is simply absent. Nothing is invented here: if
 *              the source fails, the endpoint fails, and the widget says so.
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

/** Keep a model answer only if it is a usable brief: a short summary, the four quick facts and at least four of the six areas. */
function shx_hw_clean_brief($raw) {
    if (!is_array($raw)) return null;
    $txt = function ($v, $max) {
        $s = trim(preg_replace('/\s+/', ' ', wp_strip_all_tags((string) $v)));
        return ('' === $s || strlen($s) > $max) ? '' : $s;
    };
    $summary = $txt(isset($raw['summary']) ? $raw['summary'] : '', 600);
    if ('' === $summary) return null;
    $src = isset($raw['guide']) && is_array($raw['guide']) ? $raw['guide'] : (isset($raw['areas']) && is_array($raw['areas']) ? $raw['areas'] : $raw);
    $out = array();
    foreach (array('work', 'money', 'people', 'home', 'health', 'travel') as $a) {
        if (!isset($src[$a]) || !is_array($src[$a])) continue;
        $do = $txt(isset($src[$a]['do']) ? $src[$a]['do'] : '', 140);
        if ('' === $do) continue;
        $out[$a] = array(
            'do'   => $do,
            'how'  => $txt(isset($src[$a]['how']) ? $src[$a]['how'] : '', 160),
            'skip' => $txt(isset($src[$a]['skip']) ? $src[$a]['skip'] : '', 140),
        );
    }
    if (count($out) < 4) return null;
    $num = isset($raw['lucky_number']) ? (int) $raw['lucky_number'] : 0;
    if ($num < 1 || $num > 9) $num = 0;
    return array(
        'summary'      => $summary,
        'mood'         => $txt(isset($raw['mood']) ? $raw['mood'] : '', 24),
        'lucky_colour' => $txt(isset($raw['lucky_colour']) ? $raw['lucky_colour'] : '', 24),
        'lucky_number' => $num,
        'focus_area'   => $txt(isset($raw['focus_area']) ? $raw['focus_area'] : '', 24),
        'areas'        => $out,
    );
}

/**
 * The day's brief for one sign: a rewrite of that sign's own real reading plus six-area everyday
 * guidance (do / how / hold back). Written once per sign per date and cached for the rest of the
 * day. Null when no key is configured or no model gave a usable answer.
 */
function shx_hw_brief($sign, $reading) {
    if (!defined('SHX_NVIDIA_KEYS') || !is_array(SHX_NVIDIA_KEYS) || !SHX_NVIDIA_KEYS) return null;

    $date = isset($reading['date']) ? (string) $reading['date'] : gmdate('Y-m-d');
    $key  = 'shx_hwb_' . $sign . '_' . str_replace('-', '', $date);
    $hit  = get_transient($key);
    if (is_array($hit) && !empty($hit['summary']) && !empty($hit['areas'])) return $hit;

    $system = 'You are the horoscope editor for SaralHelp, an India-first publication. You rewrite the day\'s real horoscope reading into one short, warm, practical daily brief for an ordinary Indian reader, and you write everyday guidance for six areas of daily life. Use only the reading given as the ground for the day\'s theme. '
        . 'Rules: warm, practical, positive Indian English in plain words; entertainment and reflection only; never predict or promise death, illness, accidents, pregnancy, legal outcomes, job loss, exam results, lottery or specific financial gains; no fear-based language, no paid remedies, no claim of scientific accuracy, no real people or politics; no medical, legal or financial advice; health items may only suggest rest, water, a walk, sleep or stretching; money items are about everyday spending habits only; do not invent events, dates, numbers or names; do not mention stars, planets or predictions inside the sentences; never quote the reading verbatim for more than a few words. '
        . 'Reply with one JSON object and nothing else, with exactly these keys: '
        . '"summary" (45 to 65 words, 2 or 3 sentences, rewrites the reading: the feel of the day, work or study, and relationships), '
        . '"mood" (one word), "lucky_colour" (one common colour name), "lucky_number" (whole number 1 to 9), '
        . '"focus_area" (exactly one of Career, Money, Relationships, Health habits, Learning, Travel, Family), '
        . '"guide" (an object with exactly six keys: work, money, people, home, health, travel; each is {"do": one concrete action, at most 90 characters, starts with a verb, "how": one concrete way to do it today, at most 110 characters, "skip": one thing to hold back, at most 90 characters, starting with "Do not" or "Avoid"}). '
        . 'Make the six areas specific to this sign\'s reading and to ordinary Indian daily life (commute, office, household, family, meals, errands). No two lines may repeat.';

    $user = "Sign: {$sign}\nDate: {$date}\nReading: {$reading['horoscope']}\n\nReturn the JSON object now.";

    $attempts = 0;
    $models = array(
        'nvidia/nemotron-3.5-super-vl-120b-a12b',
        'nvidia/nemotron-3.5-lightning-30b-a3b',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    );

    foreach ($models as $model) {
        foreach (SHX_NVIDIA_KEYS as $api_key) {
            if (++$attempts > 8) return null;   // bounded: a request never waits on the whole pool
            $res = wp_remote_post('https://integrate.api.nvidia.com/v1/chat/completions', array(
                'timeout' => 28,
                'headers' => array(
                    'Authorization' => 'Bearer ' . $api_key,
                    'Content-Type'  => 'application/json',
                    'Accept'        => 'application/json',
                ),
                'body'    => wp_json_encode(array(
                    'model'                 => $model,
                    'temperature'           => 0.5,
                    'top_p'                 => 0.9,
                    'max_tokens'            => 1800,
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
            if (401 === $code || 403 === $code || 429 === $code) {
                continue;   // that key is not usable right now: try the next one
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
            $clean = is_array($decoded) ? shx_hw_clean_brief($decoded) : null;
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
                    'guide' => shx_hw_brief($sign, $data),
                )));
            } else {
                $res = rest_ensure_response(array('data' => $data));
            }
            $res->header('Cache-Control', 'no-store, max-age=0');
            return $res;
        },
    ));
});
