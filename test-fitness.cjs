const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const script = fs.readFileSync(`${__dirname}/fitness.html`, 'utf8').split('<script>')[1].split('</script>')[0];
const elements = new Map();
const buttons = [];
function element() {
  return {
    add(option) { this.value ??= option.value; },
    setAttribute() {},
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
vm.runInNewContext(script, {
  document: { getElementById:get, createElement:element },
  Option: class { constructor(text,value) { this.text=text; this.value=value; } },
  localStorage: { getItem:()=>stored, setItem:(key,value)=>{stored=value;} },
  confirm:()=>true
});
// Use a fixed week, independent of the machine's date.
get('date').value = '2026-12-01';
get('exercise').value = '卧推';
for (const [id,value] of Object.entries({weight:0,reps:1,sets:1})) get(id).valueAsNumber=value;
get('entry').onsubmit({preventDefault(){}});
const chart = get('bodyChart').innerHTML;
for (const expected of ['1,440 kg · 4 组','2,460 kg · 6 组','900 kg · 6 组','3,420 kg · 6 组']) assert.ok(chart.includes(expected), expected);
assert.equal(get('volume').textContent,'8,220');
assert.ok(!chart.includes('NaN'));
get('next').onclick();
assert.equal(get('volume').textContent,'0');
assert.equal((get('bodyChart').innerHTML.match(/本周未练/g)||[]).length,4);
assert.ok(!get('bodyChart').innerHTML.includes('NaN'));
get('prev').onclick();
// Delete one loaded legacy record and verify all summaries update.
buttons[0].onclick();
assert.equal(get('volume').textContent,'6,780');
assert.ok(get('bodyChart').innerHTML.includes('0 kg · 1 组'));
assert.equal(JSON.parse(stored).length,7);
console.log('PASS: legacy records, all 7 exercise mappings, regional totals, empty week, zero weight, week navigation and deletion.');
