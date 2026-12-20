// All dimensions in centimetres. The body and lid share a physical hinge axis.
export const chest = String.raw`
s.set({
  title:'The tide atlas', eyebrow:'Chart chest', metresPerUnit:.01, sourceUnit:'cm',
  playing:false, seekable:true, clearFooter:true, accent:'#ffbd64',
  sky:'#321b39', horizon:'#0d243c', light:'#ffb571', sun:[5,-3,7],
  ambient:.5, intensity:1.9, exposure:1.15, shadows:1536
});
const ink = {color:'#132835', roughness:.43};
const lacquer = {color:'#116568', roughness:.34, metal:.16};
const leaf = {color:'#41afa3', roughness:.34, metal:.18};
const oak = {color:'#884328', pattern:'wood', grain:.36, roughness:.48};
const gilt = {color:'#f3b457', pattern:'brushed', grain:.2, metal:.72, roughness:.36};
const aged = {color:'#a05b30', metal:.58, roughness:.43};
const pearl = {color:'#ffe7b4', roughness:.33, metal:.15};
const ruby = {color:'#c63d2c', roughness:.22, metal:.1};
const key = '#0d1622', velvet = '#63233c';
const box = (id,at,size,m,bevel=.1) => s.box(id,at,size,m,{bevel});
const disc = (id,at,r,h,m) => s.rod(id,at,[at[0],at[1],at[2]+h],r,m);
const tau = 2*Math.PI;

function surround(id,at,w,h,t,finish) {
  s.group(id,{at},()=>{
    for(const k of [-1,1]){
      box(id+'X'+k,[0,k*(h-t)/2,0],[w,t,t],finish,t*.22);
      box(id+'Y'+k,[k*(w-t)/2,0,0],[t,h-2*t,t],finish,t*.22);
    }
  });
}

// Split each point along its ridge so the two faces take different light.
function rose(id,at,r) {
  s.group(id,{at,scale:[r,r,r]},()=>{
    disc(id+'band',[0,0,0],1,.047,gilt);
    disc(id+'field',[0,0,.047],.945,.018,ink);
    s.ring(id+'rule',[0,0,.068],.715,.013,leaf);
    for(let i=0;i<8;i++){
      s.group(id+'ray'+i,{turn:[0,0,i*45]},()=>{
        const len = i%2 ? .64 : .86;
        for (const k of [-1,1]) {
          const a=[0,.15,.068], b=[k*.127,.271,.068], c=[0,len,.068], d=[0,.271,.142];
          const faces=[[0,1,3],[3,1,2],[0,3,2],[0,2,1]];
          s.mesh(id+'facet'+i+'_'+k,[a,b,c,d],k>0?faces:faces.map(f=>f.reverse()),
            k<0 ? aged : (i===0 ? ruby : pearl),{crease:0});
        }
      });
    }
    for(let i=0;i<24;i++){
      const a=tau*(i+.5)/24;
      s.box(id+'tick'+i,[.846*Math.cos(a),.846*Math.sin(a),.077],[.075,.023,.022],
        gilt,{turn:[0,0,(i+.5)*15]});
    }
    disc(id+'hub',[0,0,.067],.162,.068,gilt);
  });
}

const pivot = [0,10.75,15.25];
s.group('mount',{at:[22,-7,0],turn:[0,0,90]},()=>{
  s.group('chest',{at:[2,3,0],title:'The tide atlas'},()=>{
    // Four turned feet and a recessed underside, without the exhibit floor.
    for(const x of [-14.8,14.8]) for(const y of [-7.2,7.2]){
      const id='foot'+(x>0?'R':'L')+(y<0?'F':'B');
      s.lathe(id,[x,y,0],[[1.12,0],[1.27,.15],[1.27,.42],[1.02,.55],[1.54,1.32],
        [1.55,1.65],[1.68,1.85],[1.68,2]],gilt);
      s.ring(id+'bead',[x,y,.64],1.08,.095,aged);
    }
    box('keel',[0,0,2.52],[36.6,21.2,1.04],ink,.23);
    box('bottomFrame',[0,0,2.08],[24,17,.42],aged);
    box('underPanel',[0,0,1.98],[23.3,16.3,.39],oak);
    for(const k of [-1,1]){
      box('skid'+k,[k*9,0,1.69],[.65,15,.31],gilt);
      for (const j of [-1,1]) disc('skidPin'+k+'_'+j,[k*9,j*6,1.43],.18,.13,key);
    }
    // A recessed maker's mark, visible only from beneath.
    s.group('makersMark',{at:[0,0,1.784],turn:[180,0,0]},()=>{
      s.ring('sealLine',[0,0,.015],2.25,.078,aged);
      for(const k of [-1,0,1]){
        const x=1.05*k;
        s.extrude('stamp'+k,[[x,-1.68+Math.abs(k)*.57],[x+.45,0],[x,1.68-Math.abs(k)*.57],
          [x-.45,0]],-.01,.11,gilt);
      }
    });
    box('bottom',[0,0,3.24],[36.2,20.8,.44],gilt);
    box('lining',[0,0,3.5],[33.8,18,.1],velvet,.04);
    // Hollow case with real side walls. The trim separates the two halves.
    for(const k of [-1,1]){
      box('wall'+k,[0,k*9.5,9.3],[36,1,11.7],lacquer);
      box('end'+k,[k*17.5,0,9.3],[1,18,11.7],lacquer);
      for(const j of [-1,1]){
        const id = 'corner'+k+'_'+j;
        box(id,[k*17.12,j*9.22,9.3],[2.1,2.1,11.7],aged,.2);
        box(id+'cap',[k*17.15,j*9.23,9.3],[1.78,2.22,11.7],gilt,.2);
        for(const z of [4.4,9.3,14.1]){
          s.rod(id+'rivet'+z,[k*17.15,j*10.3,z],[k*17.15,j*10.47,z],.22,ink,{segments:16});
        }
      }
    }
    surround('lip',[0,0,15],35.95,19.95,.42,gilt);
    s.group('face',{at:[0,-10,9.25],turn:[90,0,0]},()=>{
      box('frontField',[0,0,.12],[31.9,10.7,.26],oak);
      surround('bookEdge',[0,0,.32],31.5,10.2,.25,gilt);
      box('tile',[-5,0,.27],[19.8,8.7,.16],ink,.06);
      rose('dial',[-5,0,.34],4.05);
      disc('dialGem',[-5,0,.87],.46,.19,ruby);
      for (const k of [-1,1]) {
        for (const row of [-1,0,1]) {
          const u=-5+k*5.7, v=-5+k*(row ? 8.7 : 9.27);
          s.rod('line'+k+'_'+row,[u,row*1.06,.36],[v,row*1.06,.36],.069,row?leaf:gilt,{segments:8});
        }
      }
      box('lockSeat',[7.8,1.7,.46],[5.5,6.35,.46],aged,.2);
      box('lockInset',[7.8,1.7,.71],[4.68,5.56,.18],ink,.08);
      for(const x of [5.9,9.7])disc('lockScrew'+x,[x,-.56,.775],.18,.16,gilt);
    });
    // A ring pull at left. The opposite end carries a different bail.
    s.group('pull',{at:[-18,0,11.5],turn:[90,0,-90]},()=>{
      surround('portBead',[0,-2.26,0],14.08,9.08,.26,leaf);
      disc('pullSeat',[0,0,0],1.61,.32,aged);
      disc('pullFace',[0,0,.32],1.35,.26,gilt);
      disc('leftPin',[0,0,.58],.52,.42,ruby);
      box('knuckle',[0,-1.42,.5],[1.52,1.1,.88],gilt,.15);
      s.ring('ring',[0,-4.05,.58],2.55,.32,gilt,{segments:56});
    });
    s.group('bail',{at:[18,0,10.5],turn:[90,0,90]},()=>{
      surround('starboardBead',[0,-1.26,0],14.08,9.08,.26,leaf);
      for(const k of [-1,1]){
        box('saddle'+k,[4*k,-.5,.25],[2.4,4.6,.5],aged,.18);
        box('drop'+k,[4*k,-1.68,.59],[.65,3.8,.65],gilt);
        disc(k===1?'rightPin':'bailPin',[4*k,0,.56],.64,.44,pearl);
      }
      box('grip',[0,-3.5,.52],[8.7,1,.92],gilt,.24);
      box('wrap',[0,-3.5,.52],[5.1,1.14,.96],ink,.22);
    });
    box('backPlate',[0,10.12,8.9],[12, .28,3.6],ink);
    for (const k of [-1,1]){
      s.rod(k<0?'backPin':'backStud',[k*4.5,10.2,8.9],[k*4.5,10.6,8.9],.4,gilt);
      box('leaf'+k,[k*11,10.2,12.04],[3.9,.54,6.15],aged,.2);
      for (const z of [10,13]) s.rod('bolt'+k+'_'+z,[k*11,10.42,z],[k*11,10.75,z],.37,gilt);
      for(const j of [-1,1]) {
        const x=11*k+1.75*j;
        s.rod('barrel'+k+'_'+j,[x-.66,10.75,15.25],[x+.66,10.75,15.25],.75,gilt);
      }
      s.rod('axle'+k,[11*k-2.48,10.75,15.25],[11*k+2.48,10.75,15.25],.29,aged);
    }
    for(const k of [-1,0,1])s.box('lozenge'+k,[k*2,10.35,8.9],[1.05,.24,1.05],
      k===0?ruby:pearl,{turn:[0,45,0],bevel:.08});

    s.group('lid',{at:pivot,title:'Hinged cover'},()=>{
      for(const k of [-1,1]){
        s.rod('movingBarrel'+k,[k*11-1,0,0],[k*11+1,0,0],.73,aged);
        box('movingLeaf'+k,[k*11,-.24,1.28],[1.84,.5,2.56],gilt);
      }
      s.group('carving',{at:[0,-pivot[1],-pivot[2]]},()=>{
        box('cover',[0,0,16.76],[36.6,21.1,2.94],ink,.34);
        box('seal',[0,0,15.75],[36.65,21.2,.48],gilt);
        box('cap',[0,0,18.21],[35.8,20.45,1.65],lacquer,.67);
        box('chart',[0,0,19.04],[30.4,15.8,.26],oak);
        surround('fillet',[0,0,19.16],30.65,16.05,.28,gilt);
        rose('compass',[0,0,19.16],5.76);
        disc('topGem',[0,0,19.91],.71,.09,ruby);
        for(const k of [-1,1]){
          box('strap'+k,[11*k,0,19.25],[2,16,.3],aged);
          for(const y of [-6,6])disc('fastener'+k+'_'+y,[11*k,y,19.35],.43,.29,gilt);
          for(const j of [-1,1]){
            box('binding'+k+'_'+j,[11*k,9.12*j,18.53],[2,3,1.62],aged,.25);
            box('belt'+k+'_'+j,[11*k,10.43*j,16.99],[2,.68,2.77],gilt,.19);
          }
        }
        // The hasp pivots away with the cover. Dark enamel marks the keyway.
        box('clasp',[7.8,-10.95,14.16],[3.6,.4,6.9],gilt,.19);
        box('haspSeat',[7.8,-10.74,16.53],[4.6,.45,1.9],aged);
        s.rod('latchStud',[7.8,-11.10,14.8],[7.8,-11.5,14.8],.55,ruby);
        s.rod('keyhole',[7.8,-11.13,12.92],[7.8,-11.25,12.92],.52,key);
        s.box('slot',[7.8,-11.21,12.34],[.49,.12,1.1],key,{bevel:.04});
        box('inner',[0,0,15.25],[32.4,17.52,.3],oak);
        surround('liner',[0,0,15.11],31,16,.18,gilt);
        box('inside',[0,0,15.09],[30.3,15.48,.13],velvet,.05);
      });
    });
    s.box('helper',[0,0,10],[50,50,50],'#ff00ff',{visible:false});
  });
});
s.box('floor',[19,-5,-.35],[30,46,.7],'#28343f',{bevel:.3});
s.rod('marker',[29,-25,0],[29,-25,4],1.25,ruby);
s.label('marker',[0,0,2],'Exhibit');
s.view('play','Chart',{target:[19,-5,15.7],yaw:120,pitch:25,fov:38,distance:100,aspect:1.08});
s.view('rear','Hinges',{target:[19,-5,14],yaw:-55,pitch:22,fov:38,distance:103,aspect:1.13});
s.view('lidView','Lid',{target:[19,-5,18],yaw:90,pitch:80,fov:37,distance:82,aspect:1.2});
s.onFrame(t=>s.pose('lid',{turn:[-40*(1-Math.cos(t*tau)),0,0]}));
for(const [label,t] of [['Open',.5],['Close',0]])s.action(label,v=>{v.setPlaying(false);v.setTime(t)});
s.test('Four feet, opening radius and fixed hinge',()=>{
  try{
    for(const foot of ['RF','RB','LF','LB'])
      s.expect(Math.abs(s.bounds('foot'+foot).lo[2])<1e-6,'Off floor');
    for(let i=0;i<=10;i++){
      s.animate(i/20,0);
      const [x,y,z]=s.point('lid'), p=s.point('latchStud');
      s.expect(Math.hypot(x-8.25,y+5,z-15.25)<1e-6,'Hinge drift');
      s.expect(Math.abs(Math.hypot(p[0]-x,p[2]-z)-Math.hypot(22.05,.45))<1e-6,'Latch drift');
    }
    s.expect(s.point('latchStud')[2]>36,'Lid failed to open');
  }finally{s.animate(0,0)}
});
`;
