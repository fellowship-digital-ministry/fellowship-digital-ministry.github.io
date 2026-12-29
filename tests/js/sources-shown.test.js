// The page used to hide an answer's sources when its wording contained phrases such as "this tool can".
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '../../assets/js/search.js'), 'utf8');

test('sources depend on what the service sends, not on the wording of the answer', () => {
  const start = code.indexOf('onDone: (data) => {', code.indexOf('sendQueryStream(requestData'));
  const body = code.slice(code.indexOf('{', start) + 1, code.indexOf('onError:', start)).replace(/\},\s*$/, '');
  const shown = (accumulatedText, sourcesData) => {
    let n = 0;
    const nothing = () => {};
    new Function('data', 'renderTimer', 'contentEl', 'accumulatedText', 'sourcesData', 'suggestedQueries', 'formatResponse',
      'setupBibleReferenceClicks', 'populateSourcesPanelAndAddToggle', 'addPrintButton', 'botMessageEl', 'state', 'query',
      'requestData', 'saveChatTurns', 'smoothScrollToBottom', 'elements', 'translate', 'clearTimeout', body)(
      {}, null, {}, accumulatedText, sourcesData, [], String, nothing, () => { n += 1; }, nothing, {},
      { conversationHistory: [], persistedTurns: [] }, 'q', {}, nothing, nothing, {}, String, nothing);
    return n;
  };
  assert.equal(shown('This tool can only report what was preached. "Quoted words."', [{ title: 'T' }]), 1);
  assert.equal(shown('This tool does not give out personal details.', []), 0);
});
