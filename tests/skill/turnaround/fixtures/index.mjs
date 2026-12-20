export { chest } from './chest.mjs';

// Camera-facing surface centers in world coordinates (cm) for the closed pose.
// These constants are authored dimensions, independent of any camera fitter.
export const chestTruth = {
  pixelTolerance: 1, dimensionTolerance: 1e-6,
  center: [19,-5,10], size: [38,23,20], hinge: [8.25,-5,15.25],
  landmarks: {
    front: ['latchStud', [30.5,2.8,14.8]],
    left: ['leftPin', [19,-24,11.5]],
    back: ['backPin', [8.4,-9.5,8.9]],
    right: ['rightPin', [15,14,10.5]],
    top: ['topGem', [19,-5,20]],
    bottom: ['footRF', [26.2,9.8,0]],
  },
};

export const basin = String.raw`
s.set({title:'Water lily', eyebrow:'Glazed ceramic', metresPerUnit:.01, sourceUnit:'cm',
  sky:'#563a6b', horizon:'#121932', ambient:.41, intensity:1.65,
  light:'#fff0ce', sun:[-3,-5,6], shadows:1024});
const jade = {color:'#1f9296', roughness:.25};
const cobalt = {color:'#154064', roughness:.27};
const gold = {color:'#ecad47', metal:.66, roughness:.36};
s.group('basin',{title:'Glazed ceramic bowl'},()=>{
  // A single solid section from the foot around the lip and into the well.
  s.lathe('bowl',[0,0,0],[
    [0,.27],[7,.27],[7,0],[7.6,0],[7.8,.69],[8.9,1.14],[10.2,2.32],
    [10.76,3.5],[11.46,4.96],[11.98,5.15],[12,5.5],[11.84,5.78],
    [11.42,5.88],[10.72,5.75],[10.46,5.52],[9.9,4.02],[9.43,3.45],
    [8.5,2.78],[7.2,2.38],[5.6,2.18],[0,2.18]
  ],jade,{segments:96,crease:32});
  for(const [id,r,z,t,m] of [
    ['lip',11.41,5.80,.16,gold],['rim',11.11,5.75,.13,cobalt],
    ['band',11.23,4.58,.15,cobalt],['foot',7.73,.51,.13,gold]
  ]) s.ring(id,[0,0,z],r,t,m,{segments:96});
  // The entire inlay is hidden by the opaque wall from all four side elevations.
  s.group('inlay',{at:[0,0,2.18],title:'Lily mosaic'},()=>{
    s.rod('pool',[0,0,0],[0,0,.06],5.4,cobalt,{segments:96});
    s.ring('goldLine',[0,0,.063],5.18,.07,gold,{segments:96});
    for(let i=0;i<12;i++){
      const h=i%2 ? 3.8 : 4.9;
      s.extrude('petal'+i,[[0,.93],[.3,1.4],[.6,2.7],[.46,h-.95],[0,h],
        [-.46,h-.95],[-.6,2.7],[-.3,1.4]],.06,.121,i%2?'#91efda':'#fff1bd',{turn:[0,0,i*30]});
    }
    s.rod('heart',[0,0,.06],[0,0,.15],.87,gold);
  });
});
s.view('hero','Bowl',{yaw:34,pitch:36,aspect:1,fov:35,distance:49});
s.view('top','Inside',{yaw:0,pitch:90,span:30,aspect:1});
s.view('edge','Edge',{yaw:0,pitch:0,span:30,aspect:1});
s.test('Inlay is inside the recess',()=>{
  const art=s.bounds('inlay');
  for (const view of ['hero','top','edge']) {
    const camera=s.camera(view,600,600);
    const [u,v]=camera.project([0,0,2.33]);
    const hit=s.firstHit(camera.ray(u,v));
    s.expect(hit && s.inside(hit.part,'inlay')===(view!=='edge'),'Unexpected sightline '+view);
  }
  s.expect(art.hi[2]<3 && art.lo[2]>2.17 && art.size[0]<11,'Check well depth');
});
`;

function block(name, size) {
  return `s.set({title:'${name}',metresPerUnit:.01,sourceUnit:'cm'});
s.box('${name}',[0,0,0],[${size.join(',')}],'#168887');
s.test('Known spans',()=>s.expect(s.bounds('${name}').size.every(
  (v,i)=>Math.abs(v-[${size.join(',')}][i])<1e-6),'Dimensions changed'));
`;
}

export const symmetric = block('symmetric', [12,12,12]);
export const wide = block('wide', [50,12,10]);
export const tall = block('tall', [8,9,48]);
export const shallow = block('shallow', [56,14,2]);
