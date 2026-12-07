/* Chittanando mockups: demo-only behaviour. Nothing is sent or stored beyond this browser tab. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  let tz = 'Asia/Kolkata';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) {}
  const inIndia = /Kolkata|Calcutta/.test(tz);
  const store = {
    get(k, d) { try { return sessionStorage.getItem(k) || d; } catch (e) { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
  };

  // ---- toast
  const toastEl = $('[data-toast]');
  let tt;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }
  $$('[data-toast-msg]').forEach((el) => el.addEventListener('click', (e) => {
    e.preventDefault();
    toast(el.getAttribute('data-toast-msg'));
  }));

  // ---- time zone helpers (slots are written in IST)
  function istToDate(s) {
    const [d, t] = s.split('T');
    const [y, m, dd] = d.split('-').map(Number);
    const [h, mi] = t.split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, dd, h, mi) - 330 * 60000);
  }
  const fmt = (opts, zone) => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: zone }, opts));
  const tzShort = (dt) => { try { return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(dt).find((p) => p.type === 'timeZoneName').value; } catch (e) { return ''; } };
  const longLocal = (dt) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }, tz).format(dt).replace(' at ', ', ') + (inIndia ? '' : ' ' + tzShort(dt));
  const shortLocal = (dt) => fmt({ weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }, tz).format(dt).replace(' at ', ', ');
  const timeLocal = (dt) => fmt({ hour: 'numeric', minute: '2-digit', hour12: true }, tz).format(dt);
  const istLabel = (dt) => fmt({ weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }, 'Asia/Kolkata').format(dt).replace(' at ', ', ') + ' IST';
  const istTime = (dt) => fmt({ hour: '2-digit', minute: '2-digit', hour12: false }, 'Asia/Kolkata').format(dt) + ' IST';

  $$('[data-tz-name]').forEach((el) => { el.textContent = tz.replace(/_/g, ' '); });

  let slot = store.get('cht-mock-slot', '2026-12-10T17:00');
  function paintWhen() {
    const dt = istToDate(slot);
    $$('[data-when-local]').forEach((el) => { el.textContent = longLocal(dt); });
    $$('[data-when-ist]').forEach((el) => { el.textContent = inIndia ? istLabel(dt) + ' (your time)' : istLabel(dt); });
  }
  $$('[data-slot]').forEach((el) => {
    const dt = istToDate(el.getAttribute('data-slot'));
    const l = $('[data-local]', el); if (l) l.textContent = shortLocal(dt);
    const i = $('[data-ist]', el); if (i) i.textContent = istTime(dt);
    el.addEventListener('click', () => store.set('cht-mock-slot', el.getAttribute('data-slot')));
  });

  // ---- date and time picker (example availability)
  const daysEl = $('[data-days]');
  const timesEl = $('[data-times]');
  if (daysEl && timesEl) {
    const days = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'];
    const taken = { '2026-12-09': [10, 11, 12, 16], '2026-12-10': [12, 13, 14], '2026-12-11': [10, 17], '2026-12-12': [], '2026-12-13': [10, 11, 12, 13, 14, 15, 16, 17], '2026-12-14': [11], '2026-12-15': [15, 16], '2026-12-16': [10, 11, 12, 13, 14, 15, 16, 17] };
    let day = slot.split('T')[0];
    if (!days.includes(day)) day = days[1];
    function renderDays() {
      daysEl.innerHTML = '';
      days.forEach((d) => {
        const dt = istToDate(d + 'T12:00');
        const full = taken[d].length >= 8;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'day'; b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(d === day));
        if (full) { b.disabled = true; b.title = 'Fully booked or blocked'; }
        b.innerHTML = `<span class="dow">${fmt({ weekday: 'short' }, 'Asia/Kolkata').format(dt)}</span><span class="dnum">${fmt({ day: 'numeric' }, 'Asia/Kolkata').format(dt)}</span><span class="dmon">${fmt({ month: 'short' }, 'Asia/Kolkata').format(dt)}</span>`;
        b.addEventListener('click', () => { day = d; renderDays(); renderTimes(); });
        daysEl.appendChild(b);
      });
    }
    function renderTimes() {
      timesEl.innerHTML = '';
      for (let h = 10; h <= 17; h++) {
        if (taken[day].includes(h)) continue;
        const key = `${day}T${String(h).padStart(2, '0')}:00`;
        const dt = istToDate(key);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'time'; b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(key === slot));
        b.innerHTML = `${inIndia ? timeLocal(dt) : shortLocal(dt)}<span class="ist">${istTime(dt)}</span>`;
        b.addEventListener('click', () => { slot = key; store.set('cht-mock-slot', slot); renderTimes(); paintWhen(); });
        timesEl.appendChild(b);
      }
      if (!timesEl.children.length) timesEl.innerHTML = '<p class="hint">No open times on this day.</p>';
    }
    renderDays(); renderTimes();
  }
  paintWhen();

  // ---- currency
  let cur = store.get('cht-mock-cur', inIndia ? 'INR' : 'USD');
  function paintCur() {
    const inr = cur === 'INR';
    $$('[data-price]').forEach((el) => { el.textContent = inr ? '₹9,000' : '$100'; });
    $$('[data-price-note]').forEach((el) => { el.textContent = inr ? 'India · price to confirm' : 'Outside India · charged in USD'; });
    $$('[data-price-alt]').forEach((el) => { el.textContent = inr ? '$100 for clients outside India' : '₹9,000 in India (price to confirm)'; });
    $$('[data-cur-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-cur-set') === cur)));
    const mi = $('[data-methods-inr]'), mu = $('[data-methods-usd]');
    if (mi && mu) { mi.hidden = !inr; mu.hidden = inr; }
  }
  $$('[data-cur-set]').forEach((b) => b.addEventListener('click', () => { cur = b.getAttribute('data-cur-set'); store.set('cht-mock-cur', cur); paintCur(); }));
  paintCur();
  $$('.rzp-methods li').forEach((li) => li.addEventListener('click', () => {
    $$('li', li.parentNode).forEach((x) => x.classList.remove('sel'));
    li.classList.add('sel');
  }));

  // ---- hold countdown
  const cd = $('[data-countdown]');
  if (cd) {
    let left = 15 * 60 - 1;
    setInterval(() => {
      left = Math.max(0, left - 1);
      cd.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    }, 1000);
  }

  // ---- mock forms
  $$('form[data-mock-form]').forEach((f) => f.addEventListener('submit', (e) => {
    const action = f.getAttribute('action') || '';
    if (/\.html$/.test(action)) return;
    e.preventDefault();
    const btn = e.submitter || $('[type=submit]', f);
    toast((btn && btn.getAttribute('data-toast-msg')) || 'Mockup: nothing is sent.');
  }));
  // data-toast-msg on a submit button should not block a navigating form
  $$('form[data-mock-form] [type=submit][data-toast-msg]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopImmediatePropagation();
  }, true));

  // ---- programme picker
  $$('[data-pick]').forEach((a) => a.addEventListener('click', () => {
    const sel = $('[data-pick-target]');
    if (sel) sel.value = a.getAttribute('data-pick');
  }));

  // ---- cookie banner
  const banner = $('[data-cookie]');
  $$('[data-cookie-open]').forEach((a) => a.addEventListener('click', (e) => {
    if (!banner) return;
    e.preventDefault();
    banner.hidden = false;
    banner.scrollIntoView({ block: 'nearest' });
  }));
  if (banner) {
    const prefs = $('[data-ck-prefs]', banner);
    $$('[data-ck]', banner).forEach((b) => b.addEventListener('click', () => {
      const k = b.getAttribute('data-ck');
      if (k === 'prefs') { prefs.hidden = !prefs.hidden; b.setAttribute('aria-expanded', String(!prefs.hidden)); return; }
      banner.hidden = true;
      toast(k === 'accept' ? "Mockup: Accepted. clarity('consent') would be called." : k === 'reject' ? 'Mockup: Rejected. Clarity keeps only limited, cookieless data.' : 'Mockup: Choices saved.');
    }));
  }

  // ---- admin calendar toggles
  $$('[data-cal]').forEach((c) => c.addEventListener('click', () => {
    const open = c.classList.contains('c-open');
    c.classList.toggle('c-open', !open); c.classList.toggle('c-blocked', open);
    c.textContent = open ? 'Blocked' : 'Open';
  }));
})();
