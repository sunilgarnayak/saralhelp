<?php
// SaralHelp — quiet-newsroom article block pattern (Blueprint v2 §5.1).
// Paste into a WPCode PHP snippet (auto-insert: Run Everywhere) or a small mu-plugin.
add_action('init', function () {
    if (!function_exists('register_block_pattern')) {
        return;
    }
    $template = <<<'HTML'
<article class="sh-article" data-pillar="news" data-category="{{CATEGORY_SLUG}}" data-cluster="{{CLUSTER_ID}}">
  <nav class="sh-crumbs" aria-label="Breadcrumb">Home / News / {{CATEGORY_LABEL}}</nav>
  <div class="sh-answer-box">
    <span class="sh-badge">{{CATEGORY_LABEL}} · {{PUBLISHED_IST}}</span>
    <span class="sh-updated">{{UPDATED_LINE_OR_EMPTY}}</span>
    <p class="sh-lead">{{DIRECT_ANSWER_45_TO_60_WORDS}}</p>
  </div>

  <h2>Key Takeaways</h2>
  <ul class="sh-bullets"><li>{{TAKEAWAY_1}}</li><li>{{TAKEAWAY_2}}</li><li>{{TAKEAWAY_3}}</li></ul>

  <h2>{{SECTION_2_HEADING}}</h2>
  <p>{{SECTION_2_PROSE}}</p>
  {{COMPARISON_TABLE_HTML}}

  <h2>{{SECTION_3_HEADING}}</h2>
  <p>{{SECTION_3_PROSE}}</p>
  {{INLINE_SVG_DIAGRAM}}

  <div class="sh-impact-card">
    <h3>What This Means For You</h3>
    <p>{{CITIZEN_IMPACT_COPY}}</p>
    <a class="sh-tool-cta" href="{{LINKED_TOOL_URL}}">{{LINKED_TOOL_LABEL}}</a>
  </div>

  <h2>Frequently Asked Questions</h2>
  <div class="sh-faq">{{FAQ_ITEMS_HTML}}</div>

  <p class="sh-disclaimer">{{YMYL_DISCLAIMER_OR_EMPTY}}</p>
  <p class="sh-sources">Sources: {{ATTRIBUTED_ORIGINAL_SOURCES}}</p>
  <script type="application/ld+json">{{JSON_LD_SCHEMA}}</script>
</article>
HTML;
    register_block_pattern('saralhelp/article-template', array(
        'title'       => 'SaralHelp Article Template',
        'description' => 'Quiet newsroom article scaffold with answer box, table, SVG, impact card, FAQ and sources.',
        'categories'  => array('text'),
        'content'     => "<!-- wp:html -->\n" . $template . "\n<!-- /wp:html -->",
    ));
});
