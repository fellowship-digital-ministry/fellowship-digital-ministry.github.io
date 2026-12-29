const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../../assets/js/search.js','utf8');
const a=src.indexOf('function fillSourcesPanel'),b=src.indexOf('/**',src.indexOf('function populateSourcesPanelAndAddToggle'));
assert(a>0&&b>a);
const dom=new JSDOM('<div id=p></div><div id=m1></div><div id=m2></div>',{runScripts:'outside-only'});
const w=dom.window;
w.eval(`var elements={sourcesPanelContent:document.getElementById('p')},opened=0;
function translate(k){return k} function toggleSourcesPanel(){opened++}
function createSourceElement(s){const d=document.createElement('div');d.className='src';d.textContent=s.title;return d}
${src.slice(a,b)}
populateSourcesPanelAndAddToggle(document.getElementById('m1'),[{title:'Psalm 62 sermon',similarity:.8}]);
populateSourcesPanelAndAddToggle(document.getElementById('m2'),[{title:'Laodiceans',similarity:.7},{title:'Other',similarity:.6}]);`);
const d=w.document,titles=()=>[...d.querySelectorAll('#p .src')].map(x=>x.textContent);
const [b1,b2]=['m1','m2'].map(i=>d.querySelector('#'+i+' button'));
b1.click(); assert.deepStrictEqual(titles(),['Psalm 62 sermon']); assert.equal(b1.getAttribute('aria-expanded'),'true');
b2.click(); assert.deepStrictEqual(titles(),['Laodiceans','Other']); assert.equal(b1.getAttribute('aria-expanded'),'false');
b1.click(); assert.deepStrictEqual(titles(),['Psalm 62 sermon']); assert.equal(w.opened,3);
console.log('sources panel: each button shows its own answer — PASS');
