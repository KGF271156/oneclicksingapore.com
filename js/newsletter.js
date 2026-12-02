// OneClick Singapore - newsletter sign-up (Mailchimp)
// Same system as OneClick Ireland: a sign-up box near the bottom of each page,
// plus a small pop-up (at most once every 30 days per visitor). Sign-ups open
// Mailchimp's own sign-up page in a new tab, which sends a "please confirm" email,
// so every subscriber has a verifiable record of consent.
//
// All OneClick sites share one Mailchimp audience. Each sign-up is labelled
// with its source (MMERGE10), e.g. "OneClick Singapore pop-up", so you can segment by site.

(function () {
  const MAILCHIMP_ACTION = 'https://oneclickireland.us18.list-manage.com/subscribe/post?u=f9ecb54ba60badf3bc27dfe87&id=a1a64d8406&f_id=00c3b6e6f0';
  const SITE = 'OneClick Singapore';
  const PRIVACY_URL = (window.OCI_ROOT || '') + 'noticeboard.html#privacy';
  const BTN_CLASS = 'btn-primary';

  const POPUP_SKIP = /noticeboard\.html$/;
  const POPUP_DELAY_MS = 30000;
  const POPUP_SNOOZE_DAYS = 30;

  // Text. On sites with a language switch these are English and translated by the site's dictionary.
  const S = {
    "eyebrow": "Free newsletter",
    "boxTitle": "Singapore, wherever you are",
    "boxText": "The best of OneClick Singapore in your inbox: new stories, what's on, and news from Singaporean communities around the world.",
    "popTitle": "Stay close to home",
    "popText": "Get the best of OneClick Singapore in your inbox.",
    "firstName": "First name",
    "email": "Your email address",
    "signUp": "Sign me up",
    "small": "Free. Unsubscribe any time.",
    "privacy": "Privacy",
    "close": "Close",
    "invalid": "Please enter a valid email address.",
    "nearlyDone": "Nearly done! Mailchimp has opened in a new tab to finish signing you up. Then check your inbox and click the confirmation link."
  };
  function T(s) { return (typeof window.OCI_T === 'function') ? window.OCI_T(s) : s; }

  const configured = /list-manage\.com\/subscribe\/post\?/.test(MAILCHIMP_ACTION);

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Submits a real form to Mailchimp in a new tab. Must be called directly
  // from a click/submit so the new tab isn't blocked.
  function subscribe(email, extra) {
    if (!configured) return Promise.resolve({ ok: false, msg: '' });
    const f = document.createElement('form');
    f.method = 'post';
    f.action = MAILCHIMP_ACTION;
    f.target = '_blank';
    f.style.display = 'none';
    const fields = Object.assign({ EMAIL: email }, extra || {});
    Object.entries(fields).forEach(([k, v]) => {
      if (!v) return;
      const i = document.createElement('input');
      i.type = 'hidden';
      i.name = k;
      i.value = v;
      f.appendChild(i);
    });
    document.body.appendChild(f);
    f.submit();
    f.remove();
    return Promise.resolve({ ok: true, msg: T(S.nearlyDone) });
  }

  window.OCNewsletter = { configured, subscribe, site: SITE };

  function formHTML() {
    return `
      <form class="nl-form" novalidate>
        <input type="text" name="FNAME" placeholder="${esc(T(S.firstName))}" autocomplete="given-name" aria-label="${esc(T(S.firstName))}">
        <input type="email" name="EMAIL" placeholder="${esc(T(S.email))}" autocomplete="email" required aria-label="${esc(T(S.email))}">
        <div class="nl-hp" aria-hidden="true"><input type="text" name="nl_website" tabindex="-1" autocomplete="off"></div>
        <button type="submit" class="btn ${BTN_CLASS}">${esc(T(S.signUp))}</button>
      </form>
      <div class="nl-status" role="status" aria-live="polite"></div>
      <p class="nl-small">${esc(T(S.small))} <a href="${PRIVACY_URL}">${esc(T(S.privacy))}</a></p>`;
  }

  function wireForm(container, source) {
    const form = container.querySelector('.nl-form');
    const status = container.querySelector('.nl-status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.nl_website.value) return; // bot
      const email = form.EMAIL.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.className = 'nl-status err';
        status.textContent = T(S.invalid);
        return;
      }
      const r = await subscribe(email, { FNAME: form.FNAME.value.trim(), MMERGE10: SITE + ' ' + source });
      status.className = 'nl-status ' + (r.ok ? 'ok' : 'err');
      status.textContent = r.msg;
      if (r.ok) {
        store('ocNewsletterJoined', '1');
        form.style.display = 'none';
        if (window.gtag) gtag('event', 'newsletter_signup', { method: source });
      }
    });
  }

  function addInlineBox() {
    const section = document.createElement('section');
    section.className = 'nl-section';
    section.innerHTML = '<div class="nl-wrap"><div class="nl-box" id="newsletter"></div></div>';
    const footer = document.querySelector('footer.site-footer') || document.getElementById('site-footer') || document.querySelector('footer');
    if (footer && footer.parentNode) footer.parentNode.insertBefore(section, footer);
    else document.body.appendChild(section);
    const host = section.querySelector('#newsletter');
    host.innerHTML = `
      <div class="nl-eyebrow">${esc(T(S.eyebrow))}</div>
      <h3>${esc(T(S.boxTitle))}</h3>
      <p>${esc(T(S.boxText))}</p>
      ${formHTML()}`;
    wireForm(host, 'sign-up');
    return host;
  }

  function setupPopup(inlineBox) {
    if (POPUP_SKIP.test(location.pathname)) return;
    if (store('ocNewsletterJoined')) return;
    const last = parseInt(store('ocNewsletterPopup') || '0', 10);
    if (last && Date.now() - last < POPUP_SNOOZE_DAYS * 864e5) return;

    let shown = false;
    function inlineVisible() {
      const r = inlineBox.getBoundingClientRect();
      return r.top < window.innerHeight && r.bottom > 0;
    }
    function show() {
      if (shown || inlineVisible()) return;
      shown = true;
      store('ocNewsletterPopup', String(Date.now()));
      const pop = document.createElement('div');
      pop.className = 'nl-pop';
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', T(S.eyebrow));
      pop.innerHTML = `
        <button class="nl-pop-close" aria-label="${esc(T(S.close))}">&times;</button>
        <h3>${esc(T(S.popTitle))}</h3>
        <p>${esc(T(S.popText))}</p>
        ${formHTML()}`;
      document.body.appendChild(pop);
      requestAnimationFrame(() => pop.classList.add('show'));
      wireForm(pop, 'pop-up');
      const close = () => { pop.classList.remove('show'); setTimeout(() => pop.remove(), 300); document.removeEventListener('keydown', onKey); };
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      pop.querySelector('.nl-pop-close').addEventListener('click', close);
      document.addEventListener('keydown', onKey);
    }
    setTimeout(show, POPUP_DELAY_MS);
    window.addEventListener('scroll', function onScroll() {
      const h = document.documentElement;
      if ((h.scrollTop + window.innerHeight) / h.scrollHeight > 0.6) {
        window.removeEventListener('scroll', onScroll);
        setTimeout(show, 1500);
      }
    }, { passive: true });
  }

  function init() {
    if (!configured) return;
    const box = addInlineBox();
    setupPopup(box);
    // Show the newsletter tick-box on the notice board form
    const row = document.getElementById('nb-newsletter-row');
    if (row) row.style.display = '';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
