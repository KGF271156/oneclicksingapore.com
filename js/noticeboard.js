// OneClick Singapore - Diaspora Notice Board (Diaspora Notice Board)
//
// Posts are sent to a Make.com scenario, which adds them to
// data/noticeboard.json in this site's GitHub repo (live within a minute or two)
// and emails info@oneclickireland.com a copy with a one-click "remove" link.
// Text fields in the JSON are base64 (UTF-8) so any characters are safe.
// Same system as the OneClick Ireland notice board.
//
// Used by the notice board page (#nb-form, #nb-list, #nb-filters).

(function () {
  const POST_WEBHOOK_URL = 'https://hook.eu1.make.com/utu34kyuybxwodzz8fxslznvxjbvuc4r';
  const DATA_URL = 'data/noticeboard.json';
  const LOCALE = 'en-SG';

  // Text shown by this script. On sites with a language switch these are
  // English and run through the site's translator (see T below).
  const TOPICS = ["Question", "Notice", "Event", "Looking for", "Family history", "Say hello"];
  const TXT = {
    "all": "All",
    "anon": "Anonymous",
    "justNow": "Just now",
    "empty": "Nothing here yet. Be the first to post.",
    "loadError": "The notice board could not be loaded right now. Please try again shortly.",
    "missing": "Please add your name, where you are, and a message.",
    "posting": "Posting...",
    "thanks": "Thanks, your post is up! It will show for everyone within a couple of minutes.",
    "failed": "Something went wrong. Please try again in a moment.",
    "nlEmail": "To get the newsletter, please add a valid email address.",
    "nlThanks": "To finish joining the newsletter, use the Mailchimp tab that opened, then check your inbox."
  };

  // Use the site's translator if it has one (EN | local switch), else show as written.
  function T(s) { return (typeof window.OCI_T === 'function') ? window.OCI_T(s) : s; }

  function decode(b64) {
    if (!b64) return '';
    try {
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    } catch (e) { return ''; }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function niceDate(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    if (!m) return '';
    const dt = new Date(+m[1], +m[2] - 1, +m[3]);
    let loc = LOCALE;
    if (typeof window.OCI_T === 'function' && document.documentElement.lang === 'en') loc = 'en-GB';
    return dt.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function loadPosts() {
    return fetch(DATA_URL + '?v=' + Date.now(), { cache: 'no-store' })
      .then(r => r.text())
      .then(t => {
        try { return JSON.parse(t); } catch (e) {
          // Tolerate small slips in the file (e.g. a stray "null" or trailing comma)
          return JSON.parse(t.replace(/null(?=\s*\{)/g, '').replace(/,\s*\]/g, ']'));
        }
      })
      .then(data => (data.posts || []).map(p => ({
        id: p.id,
        date: p.date,
        name: decode(p.name) || T(TXT.anon),
        country: decode(p.country),
        topic: decode(p.topic) || TOPICS[TOPICS.length - 1],
        message: decode(p.message),
      })).filter(p => p.message));
  }

  function postHTML(p) {
    const where = p.country ? `<span class="nb-where">${esc(p.country)}</span>` : '';
    return `
      <article class="nb-post${p._fresh ? ' fresh' : ''}">
        <span class="nb-topic">${esc(T(p.topic))}</span>
        <div class="nb-meta"><strong>${esc(p.name)}</strong>${where}<span class="nb-date">${p._fresh ? esc(T(TXT.justNow)) : esc(niceDate(p.date))}</span></div>
        <p class="nb-msg">${esc(p.message)}</p>
      </article>`;
  }

  async function send(payload) {
    const res = await fetch(POST_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Request failed');
  }

  function init() {
    const list = document.getElementById('nb-list');
    const form = document.getElementById('nb-form');
    const filters = document.getElementById('nb-filters');
    if (!list) return;

    let posts = [];
    let current = 'All';

    function render() {
      const shown = current === 'All' ? posts : posts.filter(p => p.topic === current);
      list.innerHTML = shown.length
        ? shown.map(postHTML).join('')
        : `<p class="nb-empty">${esc(T(TXT.empty))}</p>`;
    }

    function renderFilters() {
      if (!filters) return;
      const used = TOPICS.filter(t => posts.some(p => p.topic === t));
      filters.innerHTML = ['All'].concat(used).map(t =>
        `<button type="button" class="nb-chip${t === current ? ' active' : ''}" data-topic="${esc(t)}">${esc(t === 'All' ? T(TXT.all) : T(t))}</button>`).join('');
      filters.querySelectorAll('.nb-chip').forEach(b => b.addEventListener('click', () => {
        current = b.getAttribute('data-topic');
        renderFilters();
        render();
      }));
    }

    loadPosts()
      .then(p => { posts = p; renderFilters(); render(); })
      .catch(() => { list.innerHTML = `<p class="nb-empty">${esc(T(TXT.loadError))}</p>`; });

    if (!form) return;
    const status = document.getElementById('nb-status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.website.value) return; // bot trap
      const name = form.nbName.value.trim();
      const country = form.nbCountry.value.trim();
      const topic = form.nbTopic.value;
      const message = form.nbMessage.value.trim();
      const email = form.nbEmail.value.trim();
      const wants = !!(form.nbNewsletter && form.nbNewsletter.checked);
      if (!name || !country || message.length < 3) {
        status.className = 'nb-status err';
        status.textContent = T(TXT.missing);
        return;
      }
      if (wants && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.className = 'nb-status err';
        status.textContent = T(TXT.nlEmail);
        return;
      }
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      status.className = 'nb-status';
      status.textContent = T(TXT.posting);
      // Open Mailchimp first, while still inside the submit, so the new tab isn't blocked
      const NL = window.OCNewsletter;
      const subP = (wants && NL && NL.configured)
        ? NL.subscribe(email, { FNAME: name.split(' ')[0], MMERGE7: country, MMERGE10: NL.site + ' notice board' })
        : Promise.resolve(null);
      try {
        await send({ name, country, topic, message, email, newsletter: wants ? 'yes' : 'no', page: '', pageTitle: '' });
        const sub = await subP;
        posts.unshift({ name, country, topic, message, date: '', _fresh: true });
        current = 'All';
        renderFilters();
        render();
        form.reset();
        status.className = 'nb-status ok';
        status.textContent = T(TXT.thanks) + (sub && sub.ok ? ' ' + T(TXT.nlThanks) : '');
        list.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (window.gtag) gtag('event', 'noticeboard_post', { topic });
      } catch (err) {
        status.className = 'nb-status err';
        status.textContent = T(TXT.failed);
      }
      btn.disabled = false;
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
