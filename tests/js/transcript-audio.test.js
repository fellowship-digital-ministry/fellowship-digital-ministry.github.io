// Archive sermons ask the search service for a recording link; without one there is no player.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const code = fs.readFileSync(path.join(__dirname, '../../assets/js/transcript-page.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../../assets/css/transcript-page.css'), 'utf8');
const ids = ['title', 'eyebrow', 'meta', 'notes', 'body', 'back', 'totop'];

async function open(videoId, audio, entry, more = '') {
  const html = ids.map((i) => `<div id="tx-${i}"></div>`).join('') + `<style>${css}</style>` +
    '<div id="tx-actions"><a class="tx-action tx-action-primary" id="tx-watch" target="_blank" hidden></a></div>';
  const dom = new JSDOM(html, { url: `https://x.test/transcript.html?v=${videoId}&t=65${more}`, runScripts: 'outside-only', pretendToBeVisual: true });
  const asked = [];
  dom.window.scrollTo = () => {};
  let plays = 0;
  dom.window.HTMLMediaElement.prototype.play = () => { plays += 1; return Promise.reject(new Error('blocked')); };
  dom.window.fetch = async (url) => {
    asked.push(url);
    if (url.includes('/audio/')) return { ok: !!audio, json: async () => ({ url: audio }) };
    if (url.includes('/transcript/')) return { ok: true, json: async () => ({ video_id: videoId, title: 'T', segments: [{ start: 60, end: 70, text: 'Hello.' }] }) };
    return { ok: !!entry, json: async () => Object.assign({ video_id: videoId }, entry) };
  };
  dom.window.eval(code);
  await new Promise((r) => setTimeout(r, 60));
  const d = dom.window.document;
  return { plays: () => plays, player: d.querySelector('audio'), stamp: d.querySelector('.tx-ts'), watch: d.getElementById('tx-watch'), asked,
    watchShown: dom.window.getComputedStyle(d.getElementById('tx-watch')).display !== 'none' };
}

test('an archive sermon plays from the private link, starting where the reader was sent', async () => {
  const p = await open('fbc-2020-01-01am-x', 'https://store.test/a.mp3?sig=1');
  assert.equal(p.player.src, 'https://store.test/a.mp3?sig=1#t=65');
  assert.equal(p.stamp.tagName, 'A');
});

test('without a recording there is no player and no dead links', async () => {
  const p = await open('fbc-2020-01-01am-x', '', { source: 'website', audio_url: '' });
  assert.equal(p.player, null);
  assert.equal(p.watchShown, false);
  assert.equal(p.stamp.tagName, 'SPAN');
});

test('sermons with their own recording or video do not ask', async () => {
  const own = await open('fbc-2020-01-01am-x', 'https://no', { source: 'website', audio_url: 'https://church.test/b.mp3' });
  assert.ok(own.player.src.startsWith('https://church.test/b.mp3') && !own.asked.some((u) => u.includes('/audio/')));
  const video = await open('M95WZQin3TU', 'https://no');
  assert.ok(video.watchShown && own.watchShown);
  assert.ok(!video.asked.some((u) => u.includes('catalog')));
  assert.ok(video.watch.href.includes('youtube.com') && !video.asked.some((u) => u.includes('/audio/')));
});

test('Listen plays on the page, and starts by itself only when a Listen button led here', async () => {
  const plain = await open('fbc-2020-01-01am-x', 'https://store.test/a.mp3');
  assert.equal(plain.plays(), 0);
  plain.watch.click();
  assert.equal(plain.plays(), 1);
  assert.equal((await open('fbc-2020-01-01am-x', 'https://store.test/a.mp3', null, '&play=1')).plays(), 1);
});

test('a Bible reference offers Listen for recordings and Watch for videos', () => {
  const viewer = fs.readFileSync(path.join(__dirname, '../../assets/js/reference-viewer.js'), 'utf8');
  const pick = (name) => { const i = viewer.indexOf(`  function ${name}(`); return viewer.slice(i, viewer.indexOf('\n  }\n', i) + 4); };
  const card = new Function('escapeHtml', 'escapeAttr', 'formatTimestamp', 'escapeRegex',
    ['hasVideo', 'transcriptUrl', 'formatPublishDate', 'sortRefs', 'renderOccurrences', 'renderOccurrenceCard'].map(pick).join('\n') +
    '\nrenderOccurrenceCard.list = function (refs) { return renderOccurrences(sortRefs(refs)); };\nreturn renderOccurrenceCard;')(String, String, String, String);
  const audio = card({ video_id: 'fbc-x', start_time: 65.4 });
  assert.ok(audio.includes('href="/transcript.html?v=fbc-x&t=65&play=1">▶ Listen') && !audio.includes('Watch') && !audio.includes('YouTube'));
  const video = card({ video_id: 'M95WZQin3TU', start_time: 65 });
  assert.ok(video.includes('▶ Watch') && !video.includes('Listen'));

  // The date a sermon was preached is shown; a sermon without one says nothing.
  assert.ok(card({ video_id: 'a', sermon_date: '20250518' }).includes('May 18, 2025'));
  assert.ok(!card({ video_id: 'a', sermon_date: null }).includes('refv-occ-meta-date'));

  // Newest first, undated last, and a sermon citing the verse twice gets one heading.
  const list = card.list([
    { video_id: 'old', sermon_title: 'Old One', sermon_date: '20120101', start_time: 5 },
    { video_id: 'none', sermon_title: 'Undated', sermon_date: null, start_time: 5 },
    { video_id: 'new', sermon_title: 'New One', sermon_date: '20260104', start_time: 90 },
    { video_id: 'new', sermon_title: 'New One', sermon_date: '20260104', start_time: 30 },
  ]);
  assert.ok(list.indexOf('New One') < list.indexOf('Old One') && list.indexOf('Old One') < list.indexOf('Undated'));
  assert.equal(list.split('New One').length - 1, 1 + 2 * 2);  // one heading, plus two data-title attributes per card
  assert.ok(list.includes('Jan 4, 2026 · 2 moments'));
});
