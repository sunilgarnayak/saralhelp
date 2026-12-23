// Unit contracts for the strict pipeline (node --test agent/validate/validate.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDiagram, validateCard, validateArticle, wordRangeFor, articleWordCount } from './validate.mjs';
import { renderDiagram, diagramFromLegacySvg, renderVisuals, renderUpscBits, renderArticleHtml, renderFaqCard, deskFor, OPINION_CATS } from '../publish/publish.mjs';

const wordsN = (n, seed = 'word') => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(' ');

function baseArticle(over = {}) {
  return {
    title: 'Test scheme expands cover for rural families',
    slug: 'test-scheme-expands-cover',
    meta_description: 'A concise test description under the length limit.',
    primary_keyword: 'test scheme',
    secondary_keywords: ['scheme cover', 'rural families', 'policy update'],
    direct_answer: wordsN(50, 'answer'),
    key_takeaways: [wordsN(12, 'take'), wordsN(12, 'point'), wordsN(12, 'note')],
    body_sections: [
      { heading: 'What changed', paragraphs: [wordsN(55, 'alpha'), wordsN(55, 'beta')] },
      { heading: 'What happens next', paragraphs: [wordsN(55, 'gamma'), wordsN(55, 'delta')] },
    ],
    table_html: '<table class="sh-table"><caption>Key facts</caption><thead><tr><th scope="col">Item</th><th scope="col">Detail</th></tr></thead><tbody><tr><td>Eligibility</td><td>Rural households</td></tr></tbody></table>',
    diagram: { type: 'flow', title: 'How the scheme works', steps: [{ label: 'Register' }, { label: 'Verify' }, { label: 'Receive benefit' }] },
    citizen_impact: 'Families can check eligibility at the official portal. Applications open with the notified window.',
    linked_tool_label: 'Check the official scheme page',
    faqs: [
      { q: 'Who is eligible?', a: wordsN(15, 'faq') },
      { q: 'When does it start?', a: wordsN(15, 'faq') },
      { q: 'Where do I apply?', a: wordsN(15, 'faq') },
      { q: 'What documents are needed?', a: wordsN(15, 'faq') },
    ],
    what_is_unconfirmed: ['Exact disbursement date'],
    tags: ['scheme', 'policy', 'rural'],
    image_subjects: ['office'],
    image_keywords: ['scheme', 'rural', 'policy'],
    image_sensitive: false,
    image_alt_hint: 'Rural families',
    upsc_bits: Array.from({ length: 5 }, (_, i) => ({
      title: 'Bit ' + (i + 1),
      syllabus_tags: ['GS2 Polity'],
      explain: 'source_anchor: official release\nstatic: Article 14\nPrelims angle: which ministry runs it\nMains angle: discuss delivery ' + wordsN(95, 'exp'),
      mcqs: [
        { question: 'Question one?', options: { a: 'One', b: 'Two', c: 'Three', d: 'Four' }, answer: 'a', explanation: wordsN(16, 'why') },
        { question: 'Question two?', options: { a: 'One', b: 'Two', c: 'Three', d: 'Four' }, answer: 'b', explanation: wordsN(16, 'why') },
      ],
      mains: { question: 'Discuss the scheme.', guideline: { demand: 'Explain', word_limit: '150 words', intro: 'Intro', body_skeleton: ['Point one', 'Point two', 'Point three'], value_addition: 'Data', conclusion: 'Close', pitfall: 'Avoid' } },
    })),
    ...over,
  };
}

const validCard = () => ({
  headline_seo: 'Scheme cover expands for rural families',
  dek: 'The update widens eligibility and adds a simpler verification step for applicants.',
  means_for_you: 'Check the official eligibility list before applying.',
  points: ['Eligibility widens', 'Verification is simpler', 'Applications open soon'],
  tag: 'Policy',
  card_visual_theme: 'civic-slate',
  svg_spark_or_badge: '<svg viewBox="0 0 120 48" width="120" height="48" aria-hidden="true"><rect width="12" height="24"/></svg>',
  sources: ['https://example.gov.in/notification'],
  alt_text: 'Policies brief',
  freshness_label: 'Today',
});

test('validateDiagram accepts structured chart/diagram specs and rejects raw markup/misshaped data', () => {
  assert.deepEqual(validateDiagram({ type: 'bars', title: 'Budget by year', series: [{ label: '2024', value: 10 }, { label: '2025', value: 14 }] }), []);
  assert.deepEqual(validateDiagram({ type: 'donut', title: 'Share', series: [{ label: 'A', value: 60 }, { label: 'B', value: 40 }] }), []);
  assert.deepEqual(validateDiagram({ type: 'gauge', title: 'Progress', series: [{ label: 'Done', value: 72 }] }), []);
  assert.deepEqual(validateDiagram({ type: 'timeline', title: 'Key dates', steps: [{ label: 'Filed' }, { label: 'Passed', detail: 'Both houses' }] }), []);
  assert.deepEqual(validateDiagram({ type: 'compare', title: 'Options', items: [{ label: 'Old', value: '30 days' }, { label: 'New', value: '7 days' }] }), []);
  assert.match(validateDiagram({ type: 'donut', title: 'Share', series: [{ label: 'A', value: 70 }, { label: 'B', value: 20 }] })[0], /sum to 100/);
  assert.match(validateDiagram({ type: 'gauge', title: 'Progress', series: [{ label: 'Done', value: 140 }] })[0], /0-100/);
  assert.match(validateDiagram({ type: 'flow', title: 'Steps', steps: [{ label: 'A' }, { label: 'B' }] })[0], /3-5/);
  assert.match(validateDiagram({ type: 'bars', title: '<b>Bad</b>', series: [{ label: 'A', value: 1 }, { label: 'B', value: 2 }] })[0], /plain text/);
  assert.match(validateDiagram({ type: 'svg', title: 'nope' })[0], /type invalid/);
});

test('validateCard requires the complete card contract', () => {
  assert.equal(validateCard(validCard()).ok, true);
  assert.equal(validateCard({ ...validCard(), points: ['a', 'b'] }).ok, false);
  assert.equal(validateCard({ ...validCard(), svg_spark_or_badge: '' }).ok, false);
  assert.equal(validateCard({ ...validCard(), card_visual_theme: 'neon' }).ok, false);
  assert.equal(validateCard({ ...validCard(), points: ['same point', 'same point', 'third'] }).ok, false);
});

test('validateArticle enforces the full article contract and bans raw model SVG', () => {
  const a = baseArticle();
  const ctx = { category: 'politics', ymyl: 'none', word_range: [100, 2000] };
  assert.equal(validateArticle(a, ctx).ok, true, validateArticle(a, ctx).errors.join('; '));
  const noDiagram = { ...a }; delete noDiagram.diagram;
  assert.match(validateArticle(noDiagram, ctx).errors.join('; '), /missing field: diagram/);
  const legacy = { ...a, svg_diagram_html: '<svg><text>x</text></svg>' };
  assert.match(validateArticle(legacy, ctx).errors.join('; '), /svg_diagram_html is banned/);
  const badBits = { ...a, upsc_bits: a.upsc_bits.slice(0, 4) };
  assert.match(validateArticle(badBits, ctx).errors.join('; '), /upsc_bits must be exactly 5/);
  assert.match(validateArticle({ ...a, key_takeaways: [wordsN(25, 'long'), wordsN(10, 'ok'), wordsN(10, 'ok')] }, ctx).errors.join('; '), /takeaway 1 >= 25 words/);
  assert.equal(articleWordCount(a) > 0, true);
  assert.deepEqual(wordRangeFor('entertainment'), [400, 600]);
  assert.deepEqual(wordRangeFor('does-not-exist'), [750, 950]);
});

test('renderDiagram outputs deterministic chart/diagram markup with no model SVG for non-chart types', () => {
  const bars = renderDiagram({ type: 'bars', title: 'Budget', series: [{ label: '2024', value: 10 }, { label: '2025', value: 14 }] });
  assert.match(bars, /sh-viz-bars/);
  assert.match(bars, /<svg /);
  const flow = renderDiagram({ type: 'flow', title: 'Steps', steps: [{ label: 'A', detail: 'First' }, { label: 'B' }, { label: 'C' }] });
  assert.match(flow, /class="sh-diag-steps"/);
  assert.equal(/<svg/.test(flow), false);
  const cmp = renderDiagram({ type: 'compare', title: 'Compare', items: [{ label: 'Old', value: '30', note: 'days' }, { label: 'New', value: '7' }] });
  assert.match(cmp, /sh-diag-compare/);
  assert.equal(renderDiagram({ type: 'nope', title: 'x' }), '');
});

test('renderVisuals filters invalid values and renders chart figure', () => {
  const html = renderVisuals([{ type: 'bars', title: 'T', series: [{ label: 'A', value: 2 }, { label: 'B', value: 0 }, { label: 'C', value: 4 }] }]);
  assert.match(html, /sh-viz-bars/);
  assert.equal((html.match(/class="sh-viz-bar"/g) || []).length, 2);
  assert.equal(renderVisuals([{ type: 'bars', title: 'T', series: [] }]), '');
});

test('legacy SVG migrates via deterministic text extraction only', () => {
  const svg = '<svg viewBox="0 0 600 300"><title>Timeline of the bill</title><text x="10" y="20">Introduced</text><text x="10" y="60">Passed</text><text x="10" y="100">Notified</text><rect fill="#ff00ff"/></svg>';
  const spec = diagramFromLegacySvg(svg);
  assert.deepEqual(spec, { type: 'flow', title: 'Timeline of the bill', steps: [{ label: 'Introduced' }, { label: 'Passed' }, { label: 'Notified' }] });
  assert.equal(/svg|rect|path/i.test(JSON.stringify(spec)), false);
  assert.equal(diagramFromLegacySvg('<svg><text>only</text></svg>'), null);
  assert.equal(diagramFromLegacySvg(''), null);
});

test('renderUpscBits uses a dynamic count and renderArticleHtml uses the new template contract', () => {
  const bits = baseArticle().upsc_bits;
  assert.match(renderUpscBits(bits), /5 exam-ready ideas/);
  assert.match(renderUpscBits(bits.slice(0, 1)), /1 exam-ready idea /);
  assert.equal(renderUpscBits([]), '');
  assert.match(renderUpscBits(bits), /Prelims angle:/);
  const a = baseArticle({ category_slug: 'politics', category_label: 'Politics', slug: 'test-scheme-expands-cover', _related: [{ link: 'https://saralhelp.com/x/', title: 'Other story', cat: 'Politics', dateHuman: '20 Dec 2026', iso: '2026-12-20T10:00:00.000Z', ex: 'Short summary' }] });
  const html = renderArticleHtml(a);
  assert.equal(/\{\{[A-Z0-9_]+\}\}/.test(html), false);
  assert.match(html, /data-desk="civic"/);
  assert.match(html, /<nav class="sha-toc"/);
  assert.match(html, /class="sha-duo"/);
  assert.match(html, /id="sha-rel-h">Related News</);
  assert.match(html, /class="sha-main"/);
 // Desktop rail holds related coverage, UPSC BITS and the impact card (no full-width dead space).
 assert.match(html, /<aside class="sha-rail"/);
 assert.equal(/<aside class="sh-upsc-widget"/.test(html), false);
 const rail = html.slice(html.indexOf('class="sha-rail"'), html.indexOf('</aside>'));
 ['sha-rel-h', 'sh-upsc-widget', 'sha-impact-h'].forEach((k) => assert.equal(rail.includes(k), true, k));
 // Post-article order: FAQ -> Related News -> UPSC BITS -> What this means.
 const order = [html.indexOf('sha-faq-h'), html.indexOf('sha-rel-h'), html.indexOf('sh-upsc-widget'), html.indexOf('sha-impact-h')];
 assert.deepEqual(order, [...order].sort((x, y) => x - y));
 assert.equal(order.every((i) => i > 0), true);
  assert.match(html, /class="sh-diag-steps"|sh-diag-steps/);
  assert.equal(html.includes('sha-cta'), false); // no linked tool slug => no dead link
  // Opinion gets a distinct notice + argument label; entertainment drops UPSC bits.
  const op = renderArticleHtml({ ...a, category_slug: 'opinion', category_label: 'Opinion & Editorial' });
  assert.match(op, /data-desk="opinion"/);
  assert.match(op, /Analysis &amp; opinion\. Not a verified news report\./);
  assert.match(op, /id="sha-answer-h">The argument</);
  assert.equal(OPINION_CATS.has('opinion'), true);
  const ent = renderArticleHtml({ ...a, category_slug: 'entertainment', category_label: 'Celebrity & Entertainment' });
  assert.equal(/sh-upsc-widget/.test(ent), false);
  // Legacy SVG is migrated at render time.
  const legacy = { ...a }; delete legacy.diagram; legacy.svg_diagram_html = '<svg><title>Stages</title><text>One</text><text>Two</text></svg>';
  assert.match(renderArticleHtml(legacy), /sh-diag-steps/);
  assert.equal(deskFor('stock-market'), 'market');
});

test('the shared template serves news and opinion: takeaway, FAQ and sources cards are conditional', () => {
  const news = renderArticleHtml(baseArticle({ category_slug: 'politics', category_label: 'Politics', _related: [] }));
  assert.match(news, /id="sha-take-h">Key takeaways</);
  assert.match(news, /href="#sha-take-h"/);
  assert.match(news, /id="sha-faq-h">Frequently asked questions</);
  assert.equal(/sha-sources/.test(news), false); // news keeps its sources in JSON-LD only
  const op = renderArticleHtml({
    title: 'Test editorial on a public question', slug: 'opinion-test', category_slug: 'opinion',
    category_label: 'Opinion & Editorial', direct_answer: wordsN(50, 'lead'),
    what_to_watch: ['Watch the debate', 'Watch the numbers', 'Watch the record'],
    body_sections: [
      { heading: 'Background', paragraphs: [wordsN(30, 'bg')] },
      { heading: 'The case for', paragraphs: [wordsN(30, 'pro')] },
      { heading: 'The counter-view', paragraphs: [wordsN(30, 'con')] },
      { heading: 'The trade-off', paragraphs: [], table_html: '<table class="sh-table"><tbody><tr><td>One</td><td>Two</td></tr></tbody></table>' },
    ],
    sources: [{ name: 'Example outlet', url: 'https://example.com/a' }],
  });
  assert.equal(/\{\{[A-Z0-9_]+\}\}/.test(op), false);
  assert.match(op, /id="sha-take-h">What to watch</);
  assert.match(op, /href="#sha-take-h"/);
  assert.equal(/sha-faqcard/.test(op), false); // no faqs => no empty FAQ card
  assert.match(op, /class="sha-card sha-sources"/); // analysis keeps its sources visible
  assert.match(op, /rel="noopener nofollow"/);
  const tradeoffAt = op.lastIndexOf('The trade-off');
  assert.match(op.slice(tradeoffAt, op.indexOf('</section>', tradeoffAt)), /sh-table-wrap/);
  assert.equal(/sh-upsc-widget/.test(op), false); // no bits => no empty widget
});

test('the daily editorial maps onto the shared template shape', async () => {
  const { opinionDraft } = await import('../editorial/run.mjs');
  const d = opinionDraft({
    title: 'A test editorial', meta_description: 'Preview.', topic_slug: 'test-topic', lead_thesis: wordsN(50, 'lead'),
    background: 'Bg.', case_for: ['Pro one.', 'Pro two.'], counter_view: ['Con one.', 'Con two.'], common_ground: 'Ground.',
    tradeoff_table_html: '<table class="sh-table"><tbody><tr><td>One</td><td>Two</td></tr></tbody></table>',
    what_to_watch: ['One', 'Two', 'Three'], verdict: 'Verdict.', sources_consulted: [{ name: 'Outlet', url: 'https://example.com/a' }],
    upsc_bits: [],
  }, { url_hero: 'https://example.com/hero.webp', width: 1280, height: 720, caption: 'Illustration (AI-generated)' });
  assert.equal(d.slug, 'opinion-test-topic');
  assert.equal(d.category_slug, 'opinion');
  assert.deepEqual(d.body_sections.map((s) => s.heading), ['Background', 'The case for', 'The counter-view', 'Common ground', 'The trade-off', 'Verdict']);
  const html = renderArticleHtml(d);
  ['The case for', 'The counter-view', 'The trade-off', 'id="sha-take-h">What to watch</', 'class="sha-card sha-sources"', 'sha-hero__cap'].forEach((k) => assert.equal(html.includes(k), true, k));
  assert.equal(/\{\{[A-Z0-9_]+\}\}/.test(html), false);
});

test('renderFaqCard: server-rendered FAQ shell with category tabs + search; bad cat rejected', () => {
  const faqs = [
    { q: 'Who is eligible?', a: 'First answer.', cat: 'The scheme' },
    { q: 'How much is paid?', a: 'Second answer.', cat: 'The scheme' },
    { q: 'Where do I apply?', a: 'Third answer.', cat: 'How to claim' },
    { q: 'When does it start?', a: 'Fourth answer.', cat: 'How to claim' },
  ];
  const html = renderFaqCard(faqs);
  assert.match(html, /class="sha-card sha-faqcard sha-faqcard--cats"/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /data-faqcat="The scheme"/);
  assert.match(html, /class="sha-faqsearch"/);
  assert.match(html, /id="sha-faq-h">Frequently asked questions</);
  assert.equal((html.match(/class="sha-faqtab"/g) || []).length, 3); // All + 2 categories
  assert.match(html, /<details class="sh-faq-item" data-faqcat="How to claim"><summary>Where do I apply\?<\/summary><p>Third answer\.<\/p><\/details>/);
  const plain = renderFaqCard([{ q: 'Only question?', a: 'Only answer.' }]);
  assert.equal(/sha-faqcard--cats|sha-faqside/.test(plain), false);
  assert.match(plain, /class="sha-faqsearch"/);
  assert.equal(renderFaqCard([]), '');
  const bad = validateArticle({ ...baseArticle(), faqs: faqs.map((f, i) => i ? f : { ...f, cat: '<b>x</b>' }) });
  assert.equal(bad.errors.some((e) => /faq 1 cat invalid/.test(e)), true);
  const ok = validateArticle(baseArticle());
  assert.equal(ok.errors.some((e) => /faq/.test(e)), false);
});
