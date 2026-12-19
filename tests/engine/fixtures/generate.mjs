import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,writeFileSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {home,read} from '../../../skills/build-html-3d/scripts/source.mjs';
import {snapshot} from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import {bundleAsset} from '../../../skills/build-html-3d/scripts/export/package.mjs';
import {run} from '../../../skills/build-html-3d/scripts/export/run.mjs';
import {readAsset,validateAsset} from '../../interchange/reader/index.mjs';
import {inspect} from '../../interchange/matrix/inspect.mjs';

const out=resolve(process.argv[2]);
assert.equal(realpathSync(resolve(out,'..')),resolve(out,'..'));
mkdirSync(out);
const hash=data=>createHash('sha256').update(data).digest('hex');
const json=obj=>JSON.stringify(obj,null,2)+'\n';

// The author API requires unique names and automatically orients box UVs.
// Inject a display-name collision and reflect a single UV chart after baking.
function stress({files,manifest}) {
  const glb=files['scene.glb'];
  const end=glb && 20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb ? glb.subarray(20,end) : files['scene.gltf']);
  const bin=glb ? glb.subarray(end+8) : files['scene.bin'];
  const node=id=>doc.nodes[manifest.idMap[id]];
  node('mirrorA').name=node('mirrorB').name='mirrors';
  const {TANGENT,TEXCOORD_0}=doc.meshes[node('mirrorB').mesh].primitives[0].attributes;
  for (const [id,size] of [[TANGENT,4],[TEXCOORD_0,2]]) {
    const a=doc.accessors[id], v=doc.bufferViews[a.bufferView];
    assert.equal(a.componentType,5126);
    assert.equal(a.count,3);
    for(let i=0;i<a.count;i++) {
      const base=(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??4*size);
      for(let k=0;k<size;k++) {
        const p=base+4*k;
        if(size===4 || k===0) bin.writeFloatLE((size===4?0:1)-bin.readFloatLE(p),p);
      }
    }
  }
  if(glb) {
    const text=Buffer.from(JSON.stringify(doc));
    assert.ok(text.length<=end-20);
    glb.fill(32,20,end);
    text.copy(glb,20);
  } else files['scene.gltf']=Buffer.from(json(doc));
  for(const row of manifest.files) {
    row.sha256=hash(files[row.path]);
    row.bytes=files[row.path].length;
  }
  files['manifest.json']=Buffer.from(json(manifest));
}

const report={};
for(const name of ['ruler','fan']) {
  const input=name==='ruler'?fileURLToPath(new URL('./ruler.js',import.meta.url)):join(home,'assets/examples/fan.js');
  const source=read(input), pose=snapshot(source);
  for(const preset of ['animated','editable']) {
    const dir=join(out,name+'-'+preset);
    const pkg=await bundleAsset(source,{preset});
    if(name==='ruler') stress(pkg);
    mkdirSync(dir);
    for(const [file,data] of Object.entries(pkg.files)) {
      mkdirSync(resolve(dir,file,'..'),{recursive:true});
      writeFileSync(join(dir,file),data,{flag:'wx'});
    }
    const {manifest}=pkg;
    const path=join(dir,'scene.'+manifest.format);
    const {issues,validatorVersion}=await validateAsset(path);
    assert.equal(issues.numErrors+issues.numWarnings,0,JSON.stringify(issues.messages.slice(0,3)));
    const asset=readAsset(path,manifest);
    const stats=inspect(name,source,pose,asset,manifest);
    const {doc,get,world}=asset;
    const index=id=>manifest.idMap[id];
    const pivot=id=>world[index(id)].slice(12,15).map(v=>Math.round(v*1e6)/1e4);
    if(name==='ruler') {
      assert.deepEqual(pivot('hinge'),[2,3,-6]);
      assert.deepEqual(pivot('arm'),[4,3,-6]);
      const normals=['mirrorA','mirrorB'].map(id=>{
        const node=doc.nodes[index(id)];
        assert.equal(node.name,'mirrors');
        const {NORMAL,TANGENT}=doc.meshes[node.mesh].primitives[0].attributes;
        return [...get(NORMAL,0),get(TANGENT,0)[3]];
      });
      assert.equal(normals[0][3],-normals[1][3]);
      assert.equal(normals[0][0],-normals[1][0]);
      stats.mirrorNormalAndSign=normals;
    } else {
      stats.rotorCm=pivot('rotor');
      const clip=doc.animations[0];
      const channel=clip.channels.find(c=>c.target.node===index('rotor') && c.target.path==='rotation');
      const {input,output}=clip.samplers[channel.sampler];
      stats.rotorLocalXYZW=Array.from({length:doc.accessors[input].count},(_,i)=>i).map(i=>[get(input,i),...get(output,i)]);
    }
    const result={validatorVersion,stats};
    if(report[name]) assert.deepEqual(report[name],result);
    report[name]=result;
    console.log(name,preset,stats);
  }
}
for(const name of ['ruler','fan']) {
  const input=name==='ruler'?fileURLToPath(new URL('./ruler.js',import.meta.url)):join(home,'assets/examples/fan.js');
  await run('views',input,join(out,name+'-views'),{transparent:true,passes:'all'});
}
writeFileSync(join(out,'measurements.json'),json(report));
const hashes={};
for(const entry of readdirSync(out,{recursive:true,withFileTypes:true})) {
  if(!entry.isFile()) continue;
  const path=join(entry.parentPath,entry.name);
  hashes[path.slice(out.length+1).replaceAll('\\','/')]=hash(readFileSync(path));
}
writeFileSync(join(out,'sha256.json'),json(hashes));
