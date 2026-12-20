import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, check } from '../../../skills/build-html-3d/scripts/source.mjs';

const source = `// Bench signal in cm. Reach is axle center to ball center.
const reach = 6;
const paint = '#e44728';
const lift = 90;
s.set({title:'Bench signal', metresPerUnit:.01, playing:false, clearFooter:true});
const steel = {color:'#235663', metal:.5};
s.box('foot',[3,0,.4],[10,4,.8],steel,{bevel:.16});
for (const k of [-1,1])
  s.box('post'+k,[0,k*.75,1.9],[1,.4,2.2],steel,{bevel:.06});
s.rod('pin',[0,-1.2,3],[0,1.2,3],.4,'#ce9e42');
s.group('arm',{at:[0,0,3]},()=>{
  s.box('beam',[reach/2,0,0],[reach,.6,.65],paint,{bevel:.07});
  s.sphere('tip',[reach,0,0],.5,'#f0c055');
});
s.sphere('pilot',[6,0,.8],.38,'#374250');
const aim = degrees => s.pose('arm',{turn:[0,-degrees,0]});
s.action('Raise',()=>aim(lift));
s.action('Lower',()=>aim(0));
let lit = false;
s.action('Lamp',()=>{
  lit = !lit;
  s.pose('pilot',{material:lit ? {color:'#85ff8d',emit:1} : '#374250'});
},{pressed:()=>lit});
for (const [id,yaw,pitch] of [['Bench',24,14],['Front',0,0]])
  s.view(id,id,{yaw,pitch,target:[3,0,5.5],distance:26});
s.test('Axle registration and 12 cm shelf clearance',()=>{
  s.expect(reach>0 && lift>0 && lift<=90,'Invalid travel');
  const pin = s.bounds('pin').center;
  try {
    for (let i=0;i<=12;i++){
      aim(lift*i/12);
      const p=s.point('arm'), q=s.bounds('tip').center;
      const distance=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]));
      s.expect(distance(p,pin)<1e-6,'Axle drift');
      s.expect(Math.abs(distance(q,pin)-reach)<1e-6,'Reach');
      s.expect(q[2]+.5<12,'Tip hits shelf');
    }
  } finally { aim(0); }
});
`;

function snapshot(body, length) {
  const s = load(body);
  check(s);
  const action = name => s.actions.find(a => a.label === name).run();
  const pilot = () => s.nodes.get('pilot').mat.color;
  const states = [pilot()];
  action('Lamp');
  states.push(pilot());
  action('Raise');
  assert(Math.abs(s.bounds('tip').center[2]-3-length)<1e-6);
  states.push(pilot());
  action('Lower');
  assert(Math.abs(s.bounds('tip').center[0]-length)<1e-6);
  action('Lamp');
  states.push(pilot());
  assert.deepEqual(states,['#374250','#85ff8d','#85ff8d','#374250']);
  const pivot = s.point('arm');
  assert(Math.hypot(...pivot.map((x,i)=>x-[0,0,3][i]))<1e-6);
  assert(Math.abs(s.bounds('foot').lo[2])<1e-6);
  return JSON.parse(JSON.stringify({pivot,foot:s.bounds('foot'),views:s.views,states,
    pilot:s.bounds('pilot'),beam:s.nodes.get('beam').mat,actions:s.actions.map(a=>a.label)}));
}

const longer = source.replace('reach = 6','reach = 8');
const baseline = snapshot(source,6);
assert.deepEqual(snapshot(longer,8),baseline);
assert.throws(()=>snapshot(source.replace('reach = 6','reach = 9'),9),/Tip hits shelf/);
assert.throws(()=>snapshot(longer.replace('at:[0,0,3]','at:[.2,0,3]'),8),/Axle drift/);
assert.notDeepEqual(snapshot(longer.replace('distance:26','distance:24'),8),baseline);
console.log(JSON.stringify(baseline,null,2));
if (process.argv[2]) {
  const folder = resolve(process.argv[2]);
  mkdirSync(folder);
  const cli = fileURLToPath(new URL('../../../skills/build-html-3d/scripts/html3d.mjs',import.meta.url));
  for (const [id,body] of [['original',source],['longer',longer]]) {
    writeFileSync(resolve(folder,id+'.js'),body,{flag:'wx'});
    execFileSync(process.execPath,[cli,'build',id+'.js',id+'.html'],{cwd:folder});
  }
}
