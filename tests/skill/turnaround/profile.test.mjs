import test from 'node:test';
import assert from 'node:assert/strict';
import { directions, filesFor, handoffFor, inputLimit, inputSlots, passesFor, sides }
  from '../../../skills/build-html-3d/scripts/export/turnaround/profile.mjs';

function sample(ids = directions, target = 'tripo-h35', requested, passes = passesFor()) {
  const settings = { passes, target, inputViews: inputSlots(ids, target, requested) };
  return { views: ids.map(id => ({id})), companions: [], settings };
}

test('Six elevations and exactly four ordered slots, separate companions and evidence', () => {
  const m = sample(directions, 'tripo-h35', 'right,back,front,left',
    passesFor({passes:'all', transparent:true, authored:true}));
  m.companions.push({id:'hero'}, {id:'player'});
  const records = filesFor(m).map(f => ({...f, bytes:inputLimit-1})).reverse();
  const plan = handoffFor(m);
  assert.equal(plan.ready, null);
  const h = handoffFor(m, records);
  assert.deepEqual(h.order, sides);
  assert.deepEqual(Object.values(h.inputs), sides.map(v => v+'-beauty.png'));
  assert.deepEqual(h.inspectionOnlyViews, ['top','bottom']);
  assert.equal(h.ready, true);
  assert.equal(records.filter(f => f.role === 'alpha').length, 6);
  assert.equal(records.filter(f => f.role === 'beauty').length, 8);
  records.find(f=>f.path==='top-beauty.png').bytes = inputLimit;
  assert.equal(handoffFor(m, records).ready, true);
  records.find(f=>f.path==='right-beauty.png').bytes = inputLimit;
  const limited = handoffFor(m, records);
  assert.equal(limited.ready, false);
  assert.deepEqual(limited.oversized,['right']);
});

test('Inspection without target, deliberate reduced slots and four-image-only export', () => {
  const m = sample(directions, null);
  assert.equal(handoffFor(m), null);
  assert.ok(!filesFor(m).some(f=>f.role==='handoff'));
  assert.deepEqual(inputSlots(directions, 'tripo-h35', 'right,front'), ['front','right']);
  assert.deepEqual(inputSlots(['front','back'], 'tripo-h35'), ['front','back']);
  const exact = filesFor(sample(sides, 'tripo-h35', undefined, passesFor({passes:'beauty'})));
  assert.equal(exact.filter(f=>f.path.endsWith('.png')).length, 4);
  assert.deepEqual(passesFor({passes:'beauty,depth'}), ['beauty','mask','depth','depth-preview']);
});

test('Reject substitutions, unavailable slots, duplicated views and wrong passes', () => {
  for (const list of ['front','front,left,left','front,top','back,right','front,bottom','front,../right'])
    assert.throws(()=>inputSlots(directions,'tripo-h35',list));
  assert.throws(()=>inputSlots(['front','left'],'tripo-h35','front,right'));
  assert.throws(()=>inputSlots(directions,null,'front,left'));
  assert.throws(()=>inputSlots(directions,'other'));
  for (const passes of ['mask','beauty,beauty','beauty,lines','beauty,sheet','beauty,../hero'])
    assert.throws(()=>passesFor({passes}));
  const m = sample(), files = filesFor(m).map(f=>({...f,bytes:100}));
  for (const patch of [{view:'top'},{role:'clay'},{path:'top-beauty.png'},
    {path:'right-clay.png'},{path:'../right-beauty.png'},{bytes:0}]) {
    const list = structuredClone(files);
    Object.assign(list.find(f=>f.path==='right-beauty.png'), patch);
    assert.throws(()=>handoffFor(m,list));
  }
  assert.throws(()=>handoffFor(m,[...files,files[0]]));
  assert.throws(()=>filesFor({...m,views:[...m.views,m.views[0]]}));
  m.settings.inputViews.reverse();
  assert.throws(()=>handoffFor(m,files));
});
