/* SaralHelp news rewrite layer — UPSC BITS widget/dialog on article pages.
   Card "means for you" moved into wp/news-feed.js (same-request rendering, v36).
   Served from R2 at https://saralhelp.com/media/site/news-rewrite.v2.js (immutable; bump on change).
   Self-contained: no dependency on news-feed internals beyond public card classes.
   Owner: liquid-glass session. Revert: remove the link from snippet #29. */
(function () {
  'use strict';
  function parseJson(v) { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- article: UPSC BITS widget + blurred dialog ---------- */
  document.documentElement.classList.add('sh-upsc-js');
  var dialog = null, lastTrigger = null;

  function openDialog(panel, trigger) {
    if (!dialog) {
      dialog = el('dialog', 'sh-upsc-dialog');
      dialog.setAttribute('aria-modal', 'true');
      document.body.appendChild(dialog);
      dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
      dialog.addEventListener('close', function () { if (lastTrigger) lastTrigger.focus(); });
      dialog.addEventListener('click', function (e) {
        var closeBtn = e.target.closest && e.target.closest('.sh-dlg-close');
        if (closeBtn) { dialog.close(); return; }
        var opt = e.target.closest && e.target.closest('.sh-mcq-opt');
        if (!opt || opt.disabled) return;
        var wrap = opt.closest('.sh-mcq');
        Array.prototype.forEach.call(wrap.querySelectorAll('.sh-mcq-opt'), function (b) {
          b.disabled = true;
          if (b.dataset.correct === '1') b.classList.add('is-correct');
          else if (b === opt) b.classList.add('is-wrong');
        });
        var explain = wrap.querySelector('.sh-mcq-explain');
        if (explain) explain.hidden = false;
      });
    }
    var titleEl = panel.querySelector('.sh-upsc-panel-title');
    while (dialog.firstChild) dialog.removeChild(dialog.firstChild);
    dialog.setAttribute('aria-label', 'UPSC BITS' + (titleEl ? ': ' + titleEl.textContent : ''));

    var head = el('div', 'sh-dlg-head');
    var h = el('h2', 'sh-dlg-title', titleEl ? titleEl.textContent : 'UPSC BITS');
    var close = el('button', 'sh-dlg-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    head.appendChild(h);
    head.appendChild(close);
    dialog.appendChild(head);

    var body = el('div', 'sh-dlg-body');
    Array.prototype.forEach.call(panel.childNodes, function (node) {
      if (node === titleEl) return;
      body.appendChild(node.cloneNode(true));
    });
    dialog.appendChild(body);

    lastTrigger = trigger || null;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    close.focus();
  }

  function wireWidget(widget) {
    Array.prototype.forEach.call(widget.querySelectorAll('.sh-upsc-btn'), function (btn) {
      btn.addEventListener('click', function () {
        var panel = widget.querySelector('[data-panel="' + btn.dataset.bit + '"]');
        if (panel) openDialog(panel, btn);
      });
    });
  }

  function buildWidgetFromBits(bits) {
    var aside = el('aside', 'sh-upsc-widget');
    aside.setAttribute('aria-label', 'UPSC BITS');
    aside.appendChild(el('h2', 'sh-upsc-title', 'UPSC BITS'));
    var sub = el('p', 'sh-upsc-sub', 'Five exam-ready ideas from this story. Tap one to revise it.');
    aside.appendChild(sub);
    var ol = el('ol', 'sh-upsc-list');
    bits.forEach(function (b, i) {
      var li = el('li');
      var btn = el('button', 'sh-upsc-btn');
      btn.type = 'button';
      btn.dataset.bit = String(i);
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.appendChild(el('span', 'sh-upsc-num', String(i + 1)));
      btn.appendChild(el('span', 'sh-upsc-bit-title', b.title || ''));
      btn.appendChild(el('span', 'sh-upsc-tag', String((b.syllabus_tags || [''])[0]).split(/[\s›>]/)[0]));
      li.appendChild(btn);
      ol.appendChild(li);
    });
    aside.appendChild(ol);
    bits.forEach(function (b, i) {
      var panel = el('div', 'sh-upsc-panel');
      panel.dataset.panel = String(i);
      panel.hidden = true;
      panel.appendChild(el('h3', 'sh-upsc-panel-title', b.title || ''));
      panel.appendChild(el('p', 'sh-upsc-tags', (b.syllabus_tags || []).join(' · ')));
      var ex = el('div', 'sh-upsc-explain');
      String(b.explain || '').split(/\n+/).forEach(function (line) {
        if (!line.trim()) return;
        var m = line.match(/^(Prelims angle:|Mains angle:)\s*(.*)$/i);
        var p = el('p');
        if (m) {
          p.appendChild(el('strong', null, m[1]));
          p.appendChild(document.createTextNode(' ' + m[2]));
        } else {
          p.textContent = line;
        }
        ex.appendChild(p);
      });
      panel.appendChild(ex);
      panel.appendChild(el('h4', null, 'Prelims practice'));
      (b.mcqs || []).forEach(function (q, qi) {
        var wrap = el('div', 'sh-mcq');
        var qp = el('p', 'sh-mcq-q');
        qp.appendChild(el('strong', null, 'Q' + (qi + 1) + '.'));
        qp.appendChild(document.createTextNode(' ' + (q.question || '')));
        wrap.appendChild(qp);
        var opts = el('ol', 'sh-mcq-opts');
        ['a', 'b', 'c', 'd'].forEach(function (k) {
          var li = el('li');
          var ob = el('button', 'sh-mcq-opt', k + '. ' + ((q.options || {})[k] || ''));
          ob.type = 'button';
          ob.dataset.correct = q.answer === k ? '1' : '0';
          li.appendChild(ob);
          opts.appendChild(li);
        });
        wrap.appendChild(opts);
        var exd = el('div', 'sh-mcq-explain');
        exd.hidden = true;
        exd.appendChild(el('strong', null, 'Answer: ' + String(q.answer || '').toUpperCase() + '.'));
        exd.appendChild(document.createTextNode(' ' + (q.explanation || '')));
        wrap.appendChild(exd);
        panel.appendChild(wrap);
      });
      if (b.mains && b.mains.question) {
        var mw = el('div', 'sh-upsc-mains');
        mw.appendChild(el('h4', null, 'Mains question'));
        mw.appendChild(el('p', 'sh-mains-q', b.mains.question));
        var g = b.mains.guideline || {};
        var dl = el('dl', 'sh-guide');
        [['What the question demands', g.demand], ['Word limit', g.word_limit], ['Intro (2-3 lines)', g.intro], ['Value addition', g.value_addition], ['Conclusion', g.conclusion], ['Common pitfall', g.pitfall]].forEach(function (pair) {
          if (!pair[1]) return;
          dl.appendChild(el('dt', null, pair[0]));
          dl.appendChild(el('dd', null, pair[1]));
        });
        if ((g.body_skeleton || []).length) {
          dl.appendChild(el('dt', null, 'Body skeleton'));
          var dd = el('dd');
          var sol = el('ol');
          g.body_skeleton.forEach(function (s) { sol.appendChild(el('li', null, s)); });
          dd.appendChild(sol);
          dl.appendChild(dd);
        }
        mw.appendChild(dl);
        panel.appendChild(mw);
      }
      aside.appendChild(panel);
    });
    return aside;
  }

  var existing = document.querySelector('.sh-upsc-widget');
  if (existing) {
    wireWidget(existing);
  } else if (document.body.classList.contains('single-post') && !document.querySelector('.sh-article-art')) {
// Template-built articles render UPSC bits themselves (exam desks only); never inject legacy copy into them.
    var mId = document.body.className.match(/postid-(\d+)/);
    if (mId) {
      fetch('/wp-json/wp/v2/posts/' + mId[1] + '?_fields=meta', { credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (post) {
          var bits = parseJson(post && post.meta && post.meta._sh_upsc);
          if (!bits || !bits.length) return;
          var host = document.querySelector('.sh-article') || document.querySelector('.entry-content');
          if (!host) return;
          var widget = buildWidgetFromBits(bits);
          if (host.firstChild) host.insertBefore(widget, host.firstChild);
          else host.appendChild(widget);
          wireWidget(widget);
        })
        .catch(function () {});
    }
  }
})();
