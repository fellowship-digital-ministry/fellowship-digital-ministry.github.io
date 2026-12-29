/**
 * Sermons page, static browse of the transcribed sermon library.
 *
 * Reads the light sermon list from the search service (titles, dates,
 * descriptions and themes) and renders it newest first, PAGE rows at a time:
 * drawing the whole library at once is slow on a phone. The filter always
 * searches every sermon. Each row links to /transcript.html?v=….
 *
 * The catalog is already sorted newest-first. The AI-generated `description`
 * (a sermon's Introduction note) is shown when present so a row is evaluable
 * without opening it; sermons not yet enriched simply show title + date.
 */
(function () {
  'use strict';

  var LIST_URL = 'https://sermon-search-api-8fok.onrender.com/data/list';
  var PAGE = 100;
  var listEl = document.getElementById('sx-list');
  var filterEl = document.getElementById('sx-filter');
  var countEl = document.getElementById('sx-count');
  if (!listEl) return;

  var all = [];
  var matches = [];
  var shown = 0;
  var moreEl = document.createElement('button');
  moreEl.type = 'button';
  moreEl.className = 'sx-more';
  moreEl.hidden = true;
  listEl.after(moreEl);
  moreEl.addEventListener('click', function () {
    var next = shown;
    showMore();
    if (listEl.children[next]) listEl.children[next].focus();
  });

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];

  function formatDate(yyyymmdd) {
    if (!yyyymmdd || yyyymmdd.length !== 8) return 'Date unknown';
    var y = yyyymmdd.slice(0, 4), m = parseInt(yyyymmdd.slice(4, 6), 10), d = parseInt(yyyymmdd.slice(6, 8), 10);
    if (!m || m < 1 || m > 12) return 'Date unknown';
    return MONTHS[m - 1] + ' ' + d + ', ' + y;
  }

  // Titles arrive like '"A Virtuous Woman"  Ruth 3:11', collapse the double
  // spaces but otherwise leave the pastor's own titling intact.
  function cleanTitle(t) {
    return (t || '').replace(/\s+/g, ' ').trim();
  }

  function escapeHTML(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render(items) {
    matches = items;
    shown = 0;
    listEl.innerHTML = '';
    if (!items.length) {
      listEl.innerHTML = '<p class="sx-empty">No transcripts match that search.</p>';
      countEl.textContent = '';
      moreEl.hidden = true;
      return;
    }
    showMore();
  }

  function showMore() {
    listEl.insertAdjacentHTML('beforeend', rows(matches.slice(shown, shown + PAGE)));
    shown = Math.min(shown + PAGE, matches.length);
    var left = matches.length - shown;
    moreEl.hidden = !left;
    moreEl.textContent = 'Show ' + Math.min(PAGE, left) + ' more';
  }

  function rows(items) {
    return items.map(function (s) {
      var href = '/transcript.html?v=' + encodeURIComponent(s.video_id);
      var desc = s.description
        ? '<p class="sx-card-desc">' + escapeHTML(s.description) + '</p>'
        : '<p class="sx-card-desc sx-card-desc-empty">Transcript available.</p>';
      return (
        '<a class="sx-card" href="' + href + '">' +
          '<div class="sx-card-meta">' +
            '<span class="sx-card-date">' + escapeHTML(formatDate(s.date)) + '</span>' +
          '</div>' +
          '<h2 class="sx-card-title">' +
            (window.boldBibleReference
              ? window.boldBibleReference(cleanTitle(s.title))
              : escapeHTML(cleanTitle(s.title))) +
          '</h2>' +
          desc +
        '</a>'
      );
    }).join('');
  }

  function applyFilter() {
    var q = (filterEl && filterEl.value || '').trim().toLowerCase();
    var items = !q ? all : all.filter(function (s) {
      var hay = [
        s.title || '',
        s.description || '',
        (s.themes || []).join(' ')
      ].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    countEl.textContent = q
      ? items.length + ' of ' + all.length + ' transcripts'
      : all.length + ' transcripts';
    render(items);
  }

  fetch(LIST_URL)
    .then(function (r) { if (!r.ok) throw new Error('list ' + r.status); return r.json(); })
    .then(function (data) {
      all = Array.isArray(data) ? data : [];
      applyFilter();
    })
    .catch(function (err) {
      console.error('Failed to load sermon list:', err);
      listEl.innerHTML = '<p class="sx-empty">Sorry, the transcript list could not be loaded right now.</p>';
    });

  if (filterEl) {
    filterEl.addEventListener('input', applyFilter);
  }

  // Floating back-to-top: show once scrolled roughly a screenful down.
  var toTopEl = document.getElementById('sx-totop');
  if (toTopEl) {
    toTopEl.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    var SHOW_AFTER = 600;
    var ticking = false;
    function syncToTop() {
      ticking = false;
      toTopEl.classList.toggle('is-visible', window.scrollY > SHOW_AFTER);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(syncToTop); }
    }, { passive: true });
    syncToTop();
  }
})();
