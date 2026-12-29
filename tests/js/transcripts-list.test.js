// The Transcripts page draws 100 rows at a time but filters the whole library.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const code = fs.readFileSync(path.join(__dirname, '../../assets/js/transcripts-page.js'), 'utf8');

test('shows 100, then more, and finds a sermon that is not on screen yet', async () => {
  const dom = new JSDOM('<input id="sx-filter"><p id="sx-count"></p><div id="sx-list"></div>', { url: 'https://x.test/', runScripts: 'outside-only' });
  const list = Array.from({ length: 250 }, (_, i) => ({ video_id: 'v' + i, title: 'Sermon ' + i, date: '20200101', description: '', themes: i === 249 ? ['Harvest'] : [] }));
  dom.window.fetch = async () => ({ ok: true, json: async () => list });
  dom.window.eval(code);
  await new Promise((r) => setTimeout(r, 20));
  const d = dom.window.document, rows = () => d.querySelectorAll('.sx-card').length, more = d.querySelector('.sx-more');
  assert.equal(rows(), 100);
  assert.equal(d.getElementById('sx-count').textContent, '250 transcripts');
  more.click(); more.click();
  assert.deepEqual([rows(), more.hidden], [250, true]);
  const f = d.getElementById('sx-filter');
  f.value = 'harvest'; f.dispatchEvent(new dom.window.Event('input'));
  assert.deepEqual([rows(), more.hidden, d.getElementById('sx-count').textContent], [1, true, '1 of 250 transcripts']);
});
