import assert from 'node:assert/strict';
import { views, project, unproject, camera } from '../../../skills/build-html-3d/scripts/export/views.mjs';
const bounds = { min:[-3,7,1],max:[5,11,5] };
const ids = ['front','right','top','left','back','bottom'];
for (const width of [123,800]) {
  const set = views(bounds,{width,height:411,ids});
  for (const v of set) {
    assert.equal(v.ppu,set[0].ppu);
    for (const x of [-3,5]) for (const y of [7,11]) for (const z of [1,5]) {
      const p = [x,y,z], q = project(v,p);
      assert.ok(q[0]>=24 && q[1]>=24 && q[0]<=width-24 && q[1]<=411-24);
      assert.ok(q[2]>v.near && q[2]<v.far);
      unproject(v,q).forEach((n,i)=>assert.ok(Math.abs(n-p[i])<1e-9));
      camera(v).project(p).forEach((n,i)=>assert.ok(Math.abs(n-q[i])<1e-9));
    }
  }
}
const [f,r,t] = views(bounds);
const p = [-2,8,5];
assert.ok(project(f,p)[0]<400 && project(r,p)[0]<400 && project(t,p)[1]>400);
for (const options of [{ids:['bad']},{ids:['top','top']},{width:48},{margin:-1}])
  assert.throws(()=>views(bounds,options));
