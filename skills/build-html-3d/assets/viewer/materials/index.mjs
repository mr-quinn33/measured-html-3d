// Optional, self-contained material inspection. No changes to the scene viewer.
import { createHash } from 'node:crypto';
import { portableMaterial } from '../../../scripts/export/material.mjs';

const style = `
*{box-sizing:border-box}
body{margin:0;background:#11171c;color:#edf1ef;font:16px/1.5 system-ui}
main{max-width:1160px;padding:clamp(16px,4vw,48px);margin:auto}
h1{font-size:clamp(26px,4vw,42px);letter-spacing:-.04em;margin:8px 0}
p{color:#adbfc7;margin:8px 0 22px;max-width:82ch}
small,b{color:#88e2cc;font:600 13px monospace;letter-spacing:.09em}
nav{display:flex;gap:20px;align-items:center;flex-wrap:wrap;margin:20px 0}
select{font:inherit;padding:8px 14px;color:inherit;background:#243039;border:1px solid #5a717f;border-radius:6px}
input{accent-color:#88e2cc}
section{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(225px,100%),1fr))}
figure{margin:0;border-radius:10px;background:#1b242b;overflow:hidden}
canvas{width:100%;display:block;background:repeating-conic-gradient(#323d45 0 25%,#29333a 0 50%) 0/24px 24px}
figcaption{padding:14px;font:13px/1.6 monospace;color:#d6e0e5;overflow-wrap:anywhere}
`;

async function gallery({materials,images}) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 320;
  const gl = surface.getContext('webgl2', {premultipliedAlpha:false, antialias:false});
  if (!gl) throw Error('WebGL 2 is required. Try a browser with graphics acceleration.');
  const program = gl.createProgram();
  function attach(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(2.*uv-1.,0.,1.);
    }`);
  attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 result;
    uniform sampler2D paint,orm,bump,ao,lightMap;
    uniform vec3 mapping[5];
    uniform vec4 base,params;
    uniform vec3 emission;
    uniform int mode,alphaMode;
    uniform float cutoff;
    uniform bool mirror,hasBump;
    vec3 srgb(vec3 x){
      return mix(12.92*x,1.055*pow(max(x,vec3(0)),vec3(1./2.4))-.055,greaterThan(x,vec3(.0031308)));
    }
    vec2 coord(vec2 st,int i){
      if((mapping[i].z>0.)!=mirror) st.x=1.-st.x;
      return st*mapping[i].xy;
    }
    void main(){
      vec2 p=(uv-.5)*2.35;
      float r=dot(p,p);
      vec3 n=vec3(p,sqrt(max(0.,1.-r)));
      vec2 st=vec2(uv.x,1.-uv.y);
      if(mode==0) st=.5+vec2(asin(clamp(p.x,-1.,1.)),-asin(clamp(p.y,-1.,1.)))/3.14159265;
      vec4 color=base*texture(paint,coord(st,0));
      vec2 rm=params.xy*texture(orm,coord(st,1)).gb;
      vec3 detail=hasBump?texture(bump,coord(st,2)).xyz*2.-1.:vec3(0,0,1);
      detail.xy*=params.z;
      if((mapping[2].z>0.)!=mirror) detail.x=-detail.x;
      detail=length(detail)>0.?normalize(detail):vec3(0,0,1);
      float occ=mix(1.,texture(ao,coord(st,3)).r,params.w);
      vec3 emit=emission*texture(lightMap,coord(st,4)).rgb;
      if(mode>0){
        vec3 value=srgb(color.rgb);
        if(mode==2) value=vec3(rm.y);
        if(mode==3) value=vec3(rm.x);
        if(mode==4) value=vec3(occ);
        if(mode==5) value=detail*.5+.5;
        if(mode==6) value=srgb(emit);
        if(mode==7) value=vec3(color.a);
        result=vec4(value,1);
        return;
      }
      if(r>=1. || (alphaMode==1 && color.a<cutoff)) discard;
      vec3 t=normalize(vec3(n.z,0.,-n.x));
      n=normalize(mat3(t,cross(t,n),n)*detail);
      vec3 l=normalize(vec3(-.5,.8,.7)),v=vec3(0,0,1),h=normalize(l+v);
      float nl=max(dot(n,l),0.),nv=max(dot(n,v),.001),nh=max(dot(n,h),0.);
      float a=max(.0064,rm.x*rm.x),d=nh*nh*(a*a-1.)+1.;
      float k=(rm.x+1.)*(rm.x+1.)/8.;
      float g=mix(nl,1.,k)*mix(nv,1.,k);
      vec3 f0=mix(vec3(.04),color.rgb,rm.y);
      vec3 f=mix(f0,vec3(1),pow(1.-dot(v,h),5.));
      vec3 diffuse=(1.-rm.y)*color.rgb*(1.-f);
      vec3 direct=nl*(diffuse+f*a*a/(4.*d*d*g));
      vec3 ambient=occ*(.18*diffuse+(.16+.35*max(n.y,0.))*f0);
      result=vec4(srgb(direct+ambient+emit),alphaMode==2?color.a:1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.disable(gl.DITHER);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  const uniform = name => gl.getUniformLocation(program,name);
  function texture(image,srgb) {
    const handle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,handle);
    if (image) gl.texImage2D(gl.TEXTURE_2D,0,srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4).fill(255));
    gl.generateMipmap(gl.TEXTURE_2D);
    return handle;
  }
  const fallback = texture();
  const textures = await Promise.all(images.map(async ({url,srgb}) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    return texture(img,srgb);
  }));
  const names = ['baseColor','metallicRoughness','normal','occlusion','emissive'];
  const uniforms = ['paint','orm','bump','ao','lightMap'];
  const cards = materials.map((m,index) => {
    const figure = document.createElement('figure');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const info = document.createElement('figcaption');
    const title = document.createElement('b');
    title.textContent = 'M'+String(index).padStart(2,'0')+' · '+m.alphaMode;
    info.append(title,document.createElement('br'),
      'Factors · Metal '+m.metallic.toFixed(2)+' · Rough '+m.roughness.toFixed(2),document.createElement('br'),
      names.filter(k => m.textures[k]).map(k => k+' UV'+m.textures[k].texCoord).join(' · ') || 'Factors only');
    figure.append(canvas,info);
    document.querySelector('section').append(figure);
    const ctx = canvas.getContext('2d');
    const samplers = names.map(k => {
      const state = m.textures[k]?.sampler;
      if (!state) return null;
      const s = gl.createSampler();
      gl.samplerParameteri(s,gl.TEXTURE_MIN_FILTER,state.minFilter);
      gl.samplerParameteri(s,gl.TEXTURE_MAG_FILTER,state.magFilter);
      gl.samplerParameteri(s,gl.TEXTURE_WRAP_S,state.wrapS);
      gl.samplerParameteri(s,gl.TEXTURE_WRAP_T,state.wrapT);
      return s;
    });
    return () => {
      names.forEach((k,i) => {
        const binding = m.textures[k];
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,binding ? textures[binding.image] : fallback);
        gl.bindSampler(i,samplers[i]);
        gl.uniform1i(uniform(uniforms[i]),i);
        gl.uniform3f(uniform('mapping['+i+']'),...(binding?.scale || [1,1]),binding?.texCoord || 0);
      });
      gl.uniform1i(uniform('hasBump'),Boolean(m.textures.normal));
      gl.uniform4fv(uniform('base'),m.baseColor);
      gl.uniform3fv(uniform('emission'),m.emissive);
      gl.uniform4f(uniform('params'),m.roughness,m.metallic,m.normalScale,m.occlusionStrength);
      gl.uniform1i(uniform('alphaMode'),['OPAQUE','MASK','BLEND'].indexOf(m.alphaMode));
      gl.uniform1f(uniform('cutoff'),m.alphaCutoff);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL drawing failed');
      ctx.clearRect(0,0,320,320);
      ctx.drawImage(surface,0,0);
    };
  });
  const select = document.querySelector('select'), mirror = document.querySelector('input');
  function render() {
    gl.uniform1i(uniform('mode'),select.selectedIndex);
    gl.uniform1i(uniform('mirror'),mirror.checked);
    cards.forEach(draw => draw());
    document.querySelector('output').textContent = cards.length+' materials';
  }
  select.onchange = mirror.onchange = render;
  render();
}

function hash(text) {
  return "'sha256-"+createHash('sha256').update(text).digest('base64')+"'";
}
export function previewHTML({materials, images = [], byId = {}}) {
  const data = {
    materials: materials.map(value => {
      const m = portableMaterial(value);
      delete m.losses;
      for (const binding of Object.values(m.textures)) {
        const index = byId[binding.id];
        if (!Number.isSafeInteger(index) || images[index]?.colorSpace !== binding.colorSpace)
          throw Error('Missing or mismatched preview texture');
        binding.image = index;
      }
      return m;
    }),
    images: images.map(image => ({
      url:'data:image/png;base64,'+Buffer.from(image.bytes).toString('base64'),
      srgb:image.colorSpace === 'srgb',
    })),
  };
  const script = ('('+gallery.toString()+')('+JSON.stringify(data)+
    ').catch(error=>{document.querySelector("output").textContent=error.message;throw error})')
    .replace(/\r\n?/g,'\n');
  const policy = "default-src 'none'; img-src data:; style-src "+hash(style)+"; script-src "+hash(script);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Portable materials</title><style>${style}</style></head>
<body><main><small>MEASURED HTML 3D</small><h1>Portable materials</h1>
<p>Inspect materials under a fixed studio light. The labels show multipliers. Choose a channel to see the result after applying maps. UV 1 mirrors UV 0 on these samples.
Each sphere has one visible surface. Blend uses source alpha over the checker.
For overlapping objects, draw opaque and masked parts first, then blend far to near.</p>
<nav><label>Channel <select><option>Studio</option><option>Base color</option>
<option>Metallic</option><option>Roughness</option><option>Occlusion</option>
<option>Tangent normal</option><option>Emission</option><option>Alpha</option></select></label>
<label><input type="checkbox"> Mirror U</label><output>Loading…</output></nav>
<section></section><script>${script}</script></main></body></html>\n`;
}
