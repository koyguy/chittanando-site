/* Funnel events for Microsoft Clarity. Never send form field values or personal data. */
(() => {
  'use strict';

  const fired = new Set();

  function callClarity() {
    try {
      if (typeof window.clarity === 'function') window.clarity.apply(window, arguments);
    } catch (_) { /* ignore */ }
  }

  function event(name) {
    if (!name) return;
    callClarity('event', name);
  }

  function eventOnce(name) {
    if (fired.has(name)) return;
    fired.add(name);
    event(name);
  }

  function setTag(key, value) {
    if (!key || value == null || value === '') return;
    const v = String(value).slice(0, 80);
    if (/[\r\n]/.test(v)) return;
    callClarity('set', key, v);
  }

  try {
    const params = new URLSearchParams(location.search);
    let src = params.get('utm_source');
    if (!src) {
      try {
        const saved = sessionStorage.getItem('cht-v2-src') || '';
        const part = saved.split(' | ').find((p) => p.indexOf('utm_source=') === 0);
        if (part) src = part.slice('utm_source='.length);
      } catch (_) { /* ignore */ }
    }
    if (src) setTag('utm_source', src);
  } catch (_) { /* ignore */ }

  function pathOf(href) {
    try {
      return new URL(href, location.href).pathname.replace(/\/+$/, '') || '/';
    } catch (_) {
      return href || '';
    }
  }

  function isSoulSpeakHref(href) {
    return /\/soul-speak$/.test(pathOf(href).toLowerCase());
  }

  function isBookHref(href) {
    try {
      return new URL(href, location.href).hash === '#book';
    } catch (_) {
      return /#book$/.test(href || '');
    }
  }

  function programFromHref(href) {
    const p = pathOf(href).toLowerCase();
    if (/\/awaken-the-genius$/.test(p)) return 'awaken-the-genius';
    if (/\/meditation$/.test(p)) return 'meditation';
    if (/\/private-coaching$/.test(p)) return 'private-coaching';
    return '';
  }

  function pageProgram() {
    const p = (location.pathname || '').toLowerCase().replace(/\/+$/, '');
    if (/\/soul-speak$/.test(p)) return 'soul-speak';
    if (/\/awaken-the-genius$/.test(p)) return 'awaken-the-genius';
    if (/\/meditation$/.test(p)) return 'meditation';
    if (/\/private-coaching$/.test(p)) return 'private-coaching';
    return '';
  }

  function onBookingOpen() {
    eventOnce('booking_open');
  }

  if (/^#book$/.test(location.hash)) onBookingOpen();
  window.addEventListener('hashchange', () => {
    if (/^#book$/.test(location.hash)) onBookingOpen();
  });

  document.addEventListener('click', (e) => {
    const target = e.target && e.target.closest ? e.target : null;
    if (!target || !target.closest) return;

    if (target.closest('#send-whatsapp')) {
      event('whatsapp_request_opened');
      return;
    }
    if (target.closest('#send-email, #email-again')) {
      event('email_request_opened');
      return;
    }

    if (target.closest('#days .day')) event('date_selected');
    if (target.closest('#times .time')) event('slot_selected');

    const a = target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';

    if (/instagram\.com/i.test(href)) event('instagram_click');
    if (/wa\.me|api\.whatsapp\.com|whatsapp:/i.test(href)) event('whatsapp_click');
    if (/^mailto:/i.test(href)) event('email_click');

    const isBtn = a.classList.contains('btn');
    if (!isBtn) return;

    if (isSoulSpeakHref(href) || /soul speak/i.test(a.textContent || '')) {
      event('cta_soul_speak_click');
    }

    if (isBookHref(href)) {
      const prog = pageProgram();
      if (prog === 'soul-speak' || prog === '') event('cta_soul_speak_click');
      else {
        setTag('program', prog);
        event('program_cta_click');
      }
      onBookingOpen();
    }

    const prog = programFromHref(href);
    if (prog) {
      setTag('program', prog);
      event('program_cta_click');
    }
  });

  document.addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (keys.indexOf(e.key) < 0) return;
    if (e.target && e.target.closest && e.target.closest('#days')) event('date_selected');
    if (e.target && e.target.closest && e.target.closest('#times')) event('slot_selected');
  });

  const form = document.getElementById('booking-form');
  if (form) {
    form.addEventListener('focusin', () => eventOnce('form_started'));
    const root = document.getElementById('booking');
    if (root && typeof MutationObserver === 'function') {
      const mo = new MutationObserver(() => {
        if (root.dataset.state === 'sent' || root.dataset.state === 'emailed') {
          eventOnce('form_submitted');
        }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['data-state'] });
    }
  }
})();
