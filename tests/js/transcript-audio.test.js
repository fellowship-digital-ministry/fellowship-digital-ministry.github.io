// Archive sermons ask the search service for a recording link; without one there is no player.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const code = fs.readFileSync(path.join(__dirname, '../../assets/js/transcript-page.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../../assets/css/transcript-page.css'), 'utf8');
const ids = ['title', 'eyebrow', 'meta', 'notes', 'body', 'back', 'totop'];

async function open(videoId, audio, entry) {
  const html = ids.map((i) => `<div id="tx-${i}"></div>`).join('') + `<style>${css}</style>` +
    '<div id="tx-actions"><a class="tx-action tx-action-primary" id="tx-watch" target="_blank" hidden></a></div>';
  const dom = new JSDOM(html, { url: `https://x.test/transcript.html?v=${videoId}&t=65`, runScripts: 'outside-only', pretendToBeVisual: true });
  const asked = [];
  dom.window.scrollTo = () => {};
  dom.window.fetch = async (url) => {
    asked.push(url);
    if (url.includes('/audio/')) return { ok: !!audio, json: async () => ({ url: audio }) };
    if (url.includes('/transcript/')) return { ok: true, json: async () => ({ video_id: videoId, title: 'T', segments: [{ start: 60, end: 70, text: 'Hello.' }] }) };
    return { ok: !!entry, json: async () => Object.assign({ video_id: videoId }, entry) };
  };
  dom.window.eval(code);
  await new Promise((r) => setTimeout(r, 60));
  const d = dom.window.document;
  return { player: d.querySelector('audio'), stamp: d.querySelector('.tx-ts'), watch: d.getElementById('tx-watch'), asked,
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
