/* SaralHelp Travel helpline widget (travel-helpline.v1.js) — Indian Railways Helpline Masthead Widget,
   source provided by the owner (uiverse-style build), adapted to /travel/ dark theme. Scoped to .rail-masthead-widget. */
(function () {
      'use strict';

      const toastEl = document.getElementById('rmwToast');
      const toastText = document.getElementById('rmwToastText');
      let toastTimer = null;

      function showToast(message) {
        if (!toastEl || !toastText) return;
        toastText.textContent = message;
        toastEl.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toastEl.classList.remove('is-visible');
        }, 2400);
      }

      function copyToClipboard(text) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
        } catch (_) {}
        document.body.removeChild(ta);
      }

      const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;

      /* Red Pills: copy + toast on desktop, native tel: dialer on touch devices */
      document.querySelectorAll('.rail-masthead-widget .rmw-red-pill').forEach((pill) => {
        pill.addEventListener('click', (e) => {
          const num = pill.getAttribute('data-copy-num');
          const label = pill.getAttribute('data-copy-label');
          if (!isTouchDevice) {
            e.preventDefault();
            copyToClipboard(num);
            showToast(`Copied ${num} — ${label}`);
          }
        });
      });

      /* Dedicated Copy 139 Utility Circle Button */
      document.querySelectorAll('.rail-masthead-widget .rmw-util-circle').forEach((btn) => {
        btn.addEventListener('click', () => {
          const num = btn.getAttribute('data-copy-num');
          const label = btn.getAttribute('data-copy-label');
          copyToClipboard(num);
          showToast(`Copied ${num} — ${label}`);
        });
      });

      /* Interactive IVRS Quick-Key Columns */
      document.querySelectorAll('.rail-masthead-widget .rmw-ivrs-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const msg = btn.getAttribute('data-ivrs-msg');
          if (msg) showToast(msg);
        });
      });

      /* Mobile Carousel Pagination Sync */
      const carousel = document.getElementById('rmwCarousel');
      const dots = Array.from(document.querySelectorAll('#rmwDots .rmw-dot'));

      if (carousel && dots.length) {
        dots.forEach((dot) => {
          dot.addEventListener('click', () => {
            const idx = Number(dot.getAttribute('data-slide'));
            const card = carousel.children[idx];
            if (card) {
              card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }
          });
        });

        let ticking = false;
        carousel.addEventListener('scroll', () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            const center = carousel.scrollLeft + carousel.clientWidth / 2;
            let closestIdx = 0;
            let minDist = Infinity;
            Array.from(carousel.children).forEach((card, idx) => {
              const cardCenter = card.offsetLeft + card.offsetWidth / 2;
              const dist = Math.abs(center - cardCenter);
              if (dist < minDist) {
                minDist = dist;
                closestIdx = idx;
              }
            });
            dots.forEach((d, i) => d.classList.toggle('is-active', i === closestIdx));
            ticking = false;
          });
        }, { passive: true });
      }
    })();