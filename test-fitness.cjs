const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const script = fs.readFileSync(`${__dirname}/fitness.html`, 'utf8').split('<script>')[1].split('</script>')[0];
const elements = new Map();
const buttons = [];
const downloads = [];
const revoked = [];
let lastBlob;
function element() {
  return {
    add(option) { this.value ??= option.value; },
    setAttribute() {},
    click() { downloads.push({name:this.download, content:lastBlob.parts.join('')}); },
    remove() {},
    replaceChildren() { buttons.length = 0; },
    insertRow() { return { insertCell() { return { append(button) { buttons.push(button); } }; } }; }
  };
}
const get = id => {
  if (!elements.has(id)) elements.set(id, element());
  return elements.get(id);
};
const sample = [
  ['卧推',60,8,3],['引体向上',70,6,3],['坐姿划船',40,10,3],
  ['实力推',30,8,3],['侧平举',5,12,3],['深蹲',80,8,3],['硬拉',100,5,3]
].map(([exercise,weight,reps,sets]) => ({exercise,weight,reps,sets,date:'2026-12-01'}));
let stored = JSON.stringify(sample);
const context = vm.createContext({
  document: { getElementById:get, createElement:element, body:{append(){}} },
  Option: class { constructor(text,value) { this.text=text; this.value=value; } },
  localStorage: { getItem:()=>stored, setItem:(key,value)=>{stored=value;} },
  confirm:()=>true,
  Blob:class { constructor(parts,options) { this.parts=parts; this.options=options; } },
  URL:{ createObjectURL(blob) {lastBlob=blob; return 'blob:test';}, revokeObjectURL(url) {revoked.push(url);} },
  setTimeout:callback=>callback()
});
vm.runInContext(script,context);
// Use a fixed week, independent of the machine's date.
get('date').value = '2026-12-01';
get('exercise').value = '卧推';
for (const [id,value] of Object.entries({weight:0,reps:1,sets:1})) get(id).valueAsNumber=value;
get('entry').onsubmit({preventDefault(){}});
const chart = get('bodyChart').innerHTML;
for (const expected of ['1,440 kg · 4 组','2,460 kg · 6 组','900 kg · 6 组','3,420 kg · 6 组']) assert.ok(chart.includes(expected), expected);
assert.equal(get('volume').textContent,'8,220');
assert.ok(!chart.includes('NaN'));
const originalStored = stored;
get('exportWeek').onclick();
assert.match(downloads[0].name,/2026-11-30_至_2026-12-06\.csv$/);
assert.ok(downloads[0].content.startsWith('\uFEFF"日期"'));
assert.ok(downloads[0].content.includes('"2026-12-01","2026-11-30","卧推","胸","60","8","3","24","1440"'));
assert.equal(downloads[0].content.trimEnd().split('\r\n').length,9);
assert.equal(lastBlob.options.type,'text/csv;charset=utf-8');
assert.equal(stored,originalStored);
assert.equal(revoked.length,1);
get('next').onclick();
assert.equal(get('volume').textContent,'0');
assert.equal((get('bodyChart').innerHTML.match(/本周未练/g)||[]).length,4);
assert.ok(!get('bodyChart').innerHTML.includes('NaN'));
get('exportWeek').onclick();
assert.equal(downloads.length,1);
assert.match(get('exportMessage').textContent,/没有记录/);
get('exportAll').onclick();
assert.equal(downloads.length,2);
assert.match(downloads[1].name,/全部/);
assert.equal(downloads[1].content,downloads[0].content);
get('prev').onclick();
// Delete one loaded legacy record and verify all summaries update.
buttons[0].onclick();
assert.equal(get('volume').textContent,'6,780');
assert.ok(get('bodyChart').innerHTML.includes('0 kg · 1 组'));
assert.equal(JSON.parse(stored).length,7);
assert.equal(context.csvCell('a,"b"\nc'),'"a,""b""\nc"');
assert.equal(context.csvCell('=1+1'),'"\'=1+1"');
assert.equal(context.csvCell(' @SUM(A1)'),'"\' @SUM(A1)"');
const sorted = context.createCSV([
  {date:'2026-12-08',exercise:'卧推',weight:2.5,reps:3,sets:2},
  {date:'2026-12-01',exercise:'卧推',weight:0,reps:1,sets:1}
]);
assert.ok(sorted.indexOf('2026-12-01')<sorted.indexOf('2026-12-08'));
assert.ok(sorted.includes('"2.5","3","2","6","15"'));
// Remove all remaining records and ensure exporting all does not download.
while (buttons.length) buttons[0].onclick();
get('exportAll').onclick();
assert.equal(downloads.length,2);
assert.equal(get('exportMessage').textContent,'还没有记录可导出。');
console.log('PASS: legacy records, all 7 exercise mappings, regional totals, empty week, zero weight, week navigation and deletion.');
console.log('PASS: CSV BOM, escaping, formula protection, numeric values, chronological order, weekly/all downloads, no mutation and empty export.');
