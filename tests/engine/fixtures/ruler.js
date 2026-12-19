s.set({title:'Calibration',metresPerUnit:0.01});
const pale='#e1ca99', dark='#28282c';
s.box('rule',[10,1,0.5],[20,2,1],pale);
for (let x=1;x<20;x++) {
  s.box('tick'+x,[x,0.5,1.125],[0.1,x%5 ? 0.5 : 1,0.25],dark);
}
s.group('axes',{at:[0,4,0]},()=>{
  s.box('right',[4,0,0],[8,0.2,0.2],pale);
  s.box('back',[0,3,0],[0.2,6,0.2],dark);
  s.box('up',[0,0,2],[0.2,0.2,4],pale);
  s.group('hinge',{at:[2,2,3],turn:[0,0,90]},()=>{
    s.box('arm',[0,-2,0],[0.5,4,0.5],dark);
  });
});
s.mesh('mirrorA',[[10,5,1],[12,5,1.5],[10,6,3]],[[0,1,2]],dark,{open:true});
s.mesh('mirrorB',[[18,5,1],[16,5,1.5],[18,6,3]],[[0,2,1]],dark,{open:true});
