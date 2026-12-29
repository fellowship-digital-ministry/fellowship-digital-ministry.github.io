// The website repository is public. Sermon text belongs behind the password.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', '..');

test('only Bible text and verse counts ship with the website', () => {
  const allowed = ['Bible-kjv-master', 'analytics', 'bible-headings', 'bible-red-letter'];
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets', 'data')).sort(), allowed.sort());
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets', 'data', 'analytics')), ['references_index.json']);
  assert.ok(!fs.existsSync(path.join(root, '_data')));
});
