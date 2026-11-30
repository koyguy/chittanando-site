/* Chittanando Clarity instrumentation. Never send form values or personal data. */
(() => {
  'use strict';

  const fired = new Set();
  const stages = ['idle', 'open', 'date', 'slot', 'form', 'submitted', 'requested'];
  let bookingStage = 'idle';
  let lastField = '';
  let formStarted = false;
  let formSubmitted = false;
  let activeMs = 0;
  let lastActive = Date.now();
  let hiddenSince = 0;

  function callClarity(method) {
    try {
      if (typeof window.clarity === 'function') {
        window.clarity.apply(window, arguments);
      }
    } catch (_) { /* ignore */ }
  }

  function event(name) {
    if (!name || typeof name !== 'string') return;
    callClarity('event', name.slice(0, 80));
  }

  function eventOnce(name) {
    if (!name || fired.has(name)) return;
    fired.add(name);
    event(name);
  }

  function setTag(key, value) {
    if (!key || value == null || value === '') return;
    const v = String(value).slice(0, 80);
    if (/[\r\n]/.test(v)) return;
    callClarity('set', key, v);
  }

  function upgrade(reason) {
    try { callClarity('upgrade', reason); } catch (_) { /* ignore */ }
  }

  function pathOnly() {
    try {
      return (location.pathname || '/').replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
    } catch (_) { return '/'; }
  }

  function pageMeta() {
    const p = pathOnly().toLowerCase();
    if (/\/privacy(?:\.html)?$/.test(p)) return { pageType: 'privacy', program: '' };
    if (/\/404(?:\.html)?$/.test(p) || document.title.indexOf('404') === 0) return { pageType: '404', program: '' };
    if (/\/soul-speak$/.test(p)) return { pageType: 'soul-speak', program: 'soul-speak' };
    if (/\/awaken-the-genius$/.test(p)) return { pageType: 'program', program: 'awaken-the-genius' };
    if (/\/meditation$/.test(p)) return { pageType: 'program', program: 'meditation' };
    if (/\/private-coaching$/.test(p)) return { pageType: 'program', program: 'private-coaching' };
    if (p === '/' || p === '/v3' || /\/v3$/.test(p)) return { pageType: 'home', program: '' };
    return { pageType: 'home', program: '' };
  }

  function deviceClass() {
    const w = window.innerWidth || 0;
    if (w < 768) return 'mobile';
    if (w < 1024) return 'tablet';
    return 'desktop';
  }

  function isMobile() {
    return (window.innerWidth || 0) < 960;
  }

  function isDesktopPointer() {
    try {
      return window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !isMobile();
    } catch (_) { return false; }
  }

  function referrerDomain() {
    try {
      if (!document.referrer) return 'direct';
      const h = new URL(document.referrer).hostname.replace(/^www\./, '');
      const here = location.hostname.replace(/^www\./, '');
      if (!h || h === here) return 'direct';
      return h.slice(0, 80);
    } catch (_) { return 'direct'; }
  }

  function timezoneRegion() {
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) { tz = ''; }
    if (/^Asia\/(Kolkata|Calcutta)$/.test(tz)) return 'india';
    return 'international';
  }

  function languageTag() {
    try {
      const lang = (navigator.language || document.documentElement.lang || 'en').toLowerCase();
      return lang.slice(0, 12);
    } catch (_) { return 'en'; }
  }

  function hashSection() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (!h) return '';
    if (h === 'book') return 'booking';
    return h.slice(0, 40);
  }

  function utmFromUrlOrStore() {
    const out = { utm_source: '', utm_medium: '', utm_campaign: '' };
    try {
      const params = new URLSearchParams(location.search);
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach((k) => {
        const v = params.get(k);
        if (v) out[k] = v;
      });
      if (!out.utm_source) {
        try {
          const saved = sessionStorage.getItem('cht-v2-src') || '';
          saved.split(' | ').forEach((part) => {
            const i = part.indexOf('=');
            if (i < 0) return;
            const k = part.slice(0, i);
            const v = part.slice(i + 1);
            if (out[k] === '' && (k === 'utm_source' || k === 'utm_medium' || k === 'utm_campaign') && v) out[k] = v;
          });
        } catch (_) { /* ignore */ }
      }
    } catch (_) { /* ignore */ }
    return out;
  }

  function visitorType() {
    try {
      const KEY = 'cht-vis';
      const SESS = 'cht-vis-session';
      const seen = localStorage.getItem(KEY);
      if (!seen) {
        localStorage.setItem(KEY, '1');
        sessionStorage.setItem(SESS, '1');
        return 'new';
      }
      if (sessionStorage.getItem(SESS)) return 'new';
      return 'returning';
    } catch (_) { return 'new'; }
  }

  function sessionGet(k) {
    try { return sessionStorage.getItem(k) || ''; } catch (_) { return ''; }
  }
  function sessionSet(k, v) {
    try { sessionStorage.setItem(k, v); } catch (_) { /* ignore */ }
  }

  function setStage(next) {
    const i = stages.indexOf(next);
    const c = stages.indexOf(bookingStage);
    if (i < 0 || i <= c) return;
    bookingStage = next;
    setTag('booking_stage', next);
  }

  /* ---- initial tags ---- */
  const meta = pageMeta();
  setTag('page_type', meta.pageType);
  if (meta.program) setTag('program', meta.program);
  const utm = utmFromUrlOrStore();
  if (utm.utm_source) setTag('utm_source', utm.utm_source);
  if (utm.utm_medium) setTag('utm_medium', utm.utm_medium);
  if (utm.utm_campaign) setTag('utm_campaign', utm.utm_campaign);
  setTag('referrer_domain', referrerDomain());
  setTag('device_class', deviceClass());
  setTag('visitor_type', visitorType());
  setTag('timezone_region', timezoneRegion());
  setTag('language', languageTag());
  let entry = sessionGet('cht-entry');
  if (!entry) {
    entry = pathOnly();
    sessionSet('cht-entry', entry);
  }
  setTag('entry_page', entry);
  let landing = sessionGet('cht-landing');
  if (!landing) {
    landing = hashSection();
    if (landing) sessionSet('cht-landing', landing);
  }
  if (landing) setTag('landing_section', landing);
  setTag('booking_stage', bookingStage);

  function onBookingOpen() {
    eventOnce('booking_open');
    setStage('open');
    upgrade('booking_started');
  }

  if (hashSection() === 'booking') onBookingOpen();
  window.addEventListener('hashchange', () => {
    if (hashSection() === 'booking') onBookingOpen();
  });

  /* ---- section visibility + dwell ---- */
  function observeSections() {
    const nodes = document.querySelectorAll('[data-track-section]');
    if (!nodes.length || !('IntersectionObserver' in window)) return;
    const visibleSince = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const name = en.target.getAttribute('data-track-section');
        if (!name) return;
        if (en.isIntersecting && en.intersectionRatio >= 0.5) {
          eventOnce('section_view_' + name);
          if (!visibleSince.has(name)) {
            visibleSince.set(name, setTimeout(() => {
              eventOnce('section_dwell_' + name + '_10s');
            }, 10000));
          }
        } else {
          const t = visibleSince.get(name);
          if (t) {
            clearTimeout(t);
            visibleSince.delete(name);
          }
        }
      });
    }, { threshold: [0.5] });
    nodes.forEach((n) => io.observe(n));
  }

  /* ---- scroll depth ---- */
  function installScroll() {
    const marks = [25, 50, 75, 90, 100];
    const onScroll = () => {
      const doc = document.documentElement;
      const max = Math.max(1, (doc.scrollHeight || 1) - (window.innerHeight || 0));
      const pct = Math.min(100, Math.round(((window.scrollY || doc.scrollTop || 0) / max) * 100));
      marks.forEach((m) => { if (pct >= m) eventOnce('scroll_' + m); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---- clicks ---- */
  function inferTrack(a) {
    const href = (a.getAttribute('href') || '');
    const text = (a.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (a.id === 'send-whatsapp' || /wa\.me\/919730013876/.test(href) && a.id !== 'wa-float' && !a.classList.contains('wa-float') && !a.classList.contains('social-link')) {
      return 'whatsapp_request_opened';
    }
    if (a.id === 'send-email' || a.id === 'email-again') return 'email_request_opened';
    if (a.id === 'wa-float' || a.classList.contains('wa-float')) return 'whatsapp_float_click';
    if (a.getAttribute('data-track')) return a.getAttribute('data-track');
    if (/instagram\.com\/chittanando/.test(href)) return 'instagram_click';
    if (/wa\.me\//.test(href)) return 'whatsapp_icon_click';
    return '';
  }

  function isSoulSpeakCta(a, href, track) {
    if (track && /soul_speak/.test(track) && /^cta_/.test(track)) return true;
    const path = (() => { try { return new URL(href, location.href).pathname.replace(/\/+$/, '').toLowerCase(); } catch (_) { return ''; } })();
    if (a.classList.contains('btn') && /\/soul-speak$/.test(path)) return true;
    if (a.classList.contains('btn') && /soul speak/i.test(a.textContent || '')) return true;
    return false;
  }

  function isBookHref(href) {
    try { return new URL(href, location.href).hash === '#book'; } catch (_) { return /#book$/.test(href || ''); }
  }

  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t || !t.closest) return;

    if (t.closest('#days-prev, #days-next')) {
      event('calendar_month_change');
      return;
    }
    if (t.closest('#days .day')) {
      event('date_selected');
      setStage('date');
      return;
    }
    if (t.closest('#times .time[disabled], #times .time[aria-disabled="true"], #times .time.is-unavailable')) {
      event('slot_unavailable_click');
      return;
    }
    if (t.closest('#times .time')) {
      event('slot_selected');
      setStage('slot');
      tagSlot(t.closest('#times .time'));
      return;
    }

    const a = t.closest('a');
    if (!a) {
      const btn = t.closest('button.btn, button[type="submit"]');
      if (btn && btn.id === 'submit-btn') return;
      if (btn && btn.getAttribute('data-track')) event(btn.getAttribute('data-track'));
      return;
    }

    const href = a.getAttribute('href') || '';
    const track = inferTrack(a);
    if (track) {
      event(track);
      if (track === 'whatsapp_request_opened' || track === 'email_request_opened') setStage('requested');
    }

    if (isSoulSpeakCta(a, href, track)) event('cta_soul_speak_click');
    if (a.classList.contains('btn') && (track || '').indexOf('cta_') === 0 && /awaken|meditation|private_coaching/.test(track)) {
      const prog = track.replace(/^cta_/, '').replace(/_programs$/, '').replace(/_/g, '-');
      if (prog) setTag('program', prog);
      event('program_cta_click');
    }
    if (isBookHref(href)) {
      if (meta.pageType === 'soul-speak' || meta.pageType === 'home') event('cta_soul_speak_click');
      else if (meta.program) {
        setTag('program', meta.program);
        event('program_cta_click');
      }
      onBookingOpen();
    }
    if (track && (/^cta_book/.test(track) || track === 'cta_soul_speak_hero' || track === 'cta_soul_speak' || track === 'cta_soul_speak_programs')) {
      upgrade('booking_started');
    }
  });

  function tagSlot(btn) {
    const iso = btn && btn.dataset && btn.dataset.start;
    if (!iso) return;
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return;
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(d));
      setTag('time_slot_period', hour < 12 ? 'morning' : 'afternoon');
      const now = new Date();
      const days = Math.max(0, Math.round((d.getTime() - now.getTime()) / 86400000));
      let bucket = '31_plus';
      if (days <= 2) bucket = '0_2';
      else if (days <= 7) bucket = '3_7';
      else if (days <= 14) bucket = '8_14';
      else if (days <= 30) bucket = '15_30';
      setTag('days_ahead', bucket);
    } catch (_) { /* ignore */ }
  }

  /* ---- keyboard date/slot ---- */
  document.addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (keys.indexOf(e.key) < 0) return;
    if (e.target && e.target.closest && e.target.closest('#days')) {
      event('date_selected');
      setStage('date');
    }
    if (e.target && e.target.closest && e.target.closest('#times')) {
      event('slot_selected');
      setStage('slot');
      const on = document.querySelector('#times .time[aria-checked="true"]') || e.target.closest('.time');
      if (on) tagSlot(on);
    }
  });

  /* ---- hover intent, desktop primary CTAs ---- */
  function installHover() {
    if (!isDesktopPointer()) return;
    document.querySelectorAll('a.btn:not(.btn-secondary):not(.arrow)').forEach((el) => {
      let timer = 0;
      const key = 'hover:' + (el.getAttribute('data-track') || el.getAttribute('href') || '');
      el.addEventListener('pointerenter', () => {
        if (fired.has(key)) return;
        timer = setTimeout(() => {
          if (fired.has(key)) return;
          fired.add(key);
          const name = (el.getAttribute('data-track') || 'cta').replace(/^cta_/, '');
          event('cta_hover_' + name);
        }, 1000);
      });
      el.addEventListener('pointerleave', () => { if (timer) clearTimeout(timer); });
      el.addEventListener('click', () => { if (timer) clearTimeout(timer); });
    });
  }

  /* ---- form fields ---- */
  const form = document.getElementById('booking-form');
  const bookingRoot = document.getElementById('booking');

  function fieldName(el) {
    if (!el) return '';
    if (el.tagName === 'BUTTON' || el.type === 'submit' || el.type === 'button') return '';
    const n = (el.name || el.id || '').replace(/^f-/, '');
    if (!n || n === 'website' || n === 'submit-btn') return '';
    return n.slice(0, 30);
  }

  if (form) {
    form.addEventListener('focusin', (e) => {
      const n = fieldName(e.target);
      if (!n) return;
      lastField = n;
      if (!formStarted) {
        formStarted = true;
        eventOnce('form_started');
        setStage('form');
        upgrade('booking_started');
      }
      eventOnce('form_field_focus_' + n);
    });
    form.addEventListener('focusout', (e) => {
      const el = e.target;
      const n = fieldName(el);
      if (!n) return;
      if (el.type === 'checkbox') {
        if (el.checked) eventOnce('form_field_completed_' + n);
        return;
      }
      if (el.type === 'radio') {
        if (el.checked) eventOnce('form_field_completed_' + n);
        return;
      }
      if (String(el.value || '').trim()) eventOnce('form_field_completed_' + n);
    });
    form.addEventListener('change', (e) => {
      const el = e.target;
      const n = fieldName(el);
      if (!n) return;
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (el.checked) eventOnce('form_field_completed_' + n);
      }
    });
    if (typeof MutationObserver === 'function') {
      const mo = new MutationObserver(() => {
        form.querySelectorAll('[id^="err-"]').forEach((err) => {
          if (!err.hidden && err.textContent) {
            const n = err.id.replace(/^err-/, '');
            if (n) eventOnce('form_validation_error_' + n);
          }
        });
        if (bookingRoot && (bookingRoot.dataset.state === 'sent' || bookingRoot.dataset.state === 'emailed')) {
          if (!formSubmitted) {
            formSubmitted = true;
            eventOnce('form_submitted');
            setStage('submitted');
          }
        }
        syncFloat();
      });
      mo.observe(form, { attributes: true, subtree: true, attributeFilter: ['hidden', 'aria-invalid', 'data-state'] });
      if (bookingRoot) mo.observe(bookingRoot, { attributes: true, attributeFilter: ['data-state'] });
    }
  }

  function maybeAbandon() {
    if (formStarted && !formSubmitted) {
      if (lastField) setTag('last_field', lastField);
      eventOnce('form_abandon');
    }
  }
  window.addEventListener('pagehide', maybeAbandon);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') maybeAbandon();
  });

  /* ---- copy of public email / WhatsApp number only (never form values) ---- */
  document.addEventListener('copy', () => {
    try {
      if (form && document.activeElement && form.contains(document.activeElement)) return;
      const sel = String(window.getSelection && window.getSelection() || '');
      if (/ig\.permaheal@gmail\.com/i.test(sel)) event('copy_email');
      if (/97300\s*13876|919730013876/.test(sel.replace(/[+\-\s]/g, ''))) event('copy_phone');
    } catch (_) { /* ignore */ }
  });

  /* ---- engagement time on a visible tab ---- */
  function tickEngagement() {
    const now = Date.now();
    if (document.visibilityState === 'visible') {
      if (!hiddenSince) activeMs += now - lastActive;
      if (activeMs >= 30000) eventOnce('engaged_30s');
      if (activeMs >= 60000) eventOnce('engaged_60s');
      if (activeMs >= 180000) eventOnce('engaged_180s');
    }
    lastActive = now;
  }
  document.addEventListener('visibilitychange', () => {
    tickEngagement();
    hiddenSince = document.visibilityState === 'hidden' ? Date.now() : 0;
  });
  setInterval(tickEngagement, 2000);

  /* ---- js_error: type only, never the message ---- */
  window.addEventListener('error', (e) => {
    const type = (e.error && e.error.name) || 'Error';
    setTag('error_type', String(type).slice(0, 40));
    event('js_error');
  });
  window.addEventListener('unhandledrejection', () => {
    setTag('error_type', 'UnhandledRejection');
    event('js_error');
  });

  /* ---- floating WhatsApp visibility ---- */
  function syncFloat() {
    const el = document.getElementById('wa-float');
    if (!el) return;
    const confirmOpen = bookingRoot && (bookingRoot.dataset.state === 'sent' || bookingRoot.dataset.state === 'emailed');
    const active = document.activeElement;
    const focusInForm = !!(isMobile() && form && active && form.contains(active) && /INPUT|TEXTAREA|SELECT/.test(active.tagName));
    const hide = !!(confirmOpen || focusInForm);
    el.hidden = hide;
  }
  document.addEventListener('focusin', syncFloat);
  document.addEventListener('focusout', () => setTimeout(syncFloat, 0));
  window.addEventListener('resize', syncFloat);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      observeSections();
      installScroll();
      installHover();
      syncFloat();
    });
  } else {
    observeSections();
    installScroll();
    installHover();
    syncFloat();
  }
})();
