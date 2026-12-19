// WebGL 2 renderer. The mesh record used by the CPU is also the source for both GPU passes.
function createRenderer(canvas, scene, { transparent = false, origin = [0, 0, 0] } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: transparent, antialias: false, depth: true });
  if (!gl) throw new Error('This scene needs a WebGL 2 browser with graphics acceleration enabled.');
  const cfg = scene.config;
  const header = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
  function program(vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, header + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const loc = new Map();
    function slot(name) {
      if (!loc.has(name)) loc.set(name, gl.getUniformLocation(p, name));
      return loc.get(name);
    }
    return {
      use() {
        gl.useProgram(p);
        return this;
      },
      mat(k, v) {
        gl.uniformMatrix4fv(slot(k), false, v);
      },
      num(k, v) {
        gl.uniform1f(slot(k), v);
      },
      vec(k, v) {
        gl.uniform3fv(slot(k), v);
      },
      sampler(k, t, i) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(slot(k), i);
      },
    };
  }
  const shadowShader = program(
    `
    layout(location=0) in vec3 position;
    layout(location=2) in mat4 model;
    uniform mat4 sunMatrix;
    void main(){ gl_Position=sunMatrix*model*vec4(position,1.); }
  `,
    'void main(){}'
  );
  const litShader = program(
    `
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in mat4 model;
    layout(location=6) in vec4 colorRough;
    layout(location=7) in vec4 response;
    layout(location=8) in float tag;
    uniform mat4 projection;
    out vec3 renderPosition,n,local;
    flat out vec4 paint,surface;
    flat out float region;
    void main(){
      local=position;
      renderPosition=(model*vec4(position,1.)).xyz;
      n=transpose(inverse(mat3(model)))*normal;
      paint=colorRough;surface=response;region=tag;
      gl_Position=projection*vec4(renderPosition,1.);
    }
  `,
    `
    uniform vec3 eye,sun,solar,forward;
    uniform highp sampler2D sunDepth;
    uniform mat4 sunMatrix;
    uniform float ambient,intensity,exposure,shadowStep,clay,seconds,parallel;
    uniform vec3 worldOffset;
    in vec3 renderPosition,n,local;
    flat in vec4 paint,surface;
    flat in float region;
    out vec4 pixel;
    float hash(vec3 p) {
      p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec3 p) {
      vec3 a=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),u.x),
                     mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),u.x),u.y),
                 mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),u.x),
                     mix(hash(a+vec3(0,1,1)),hash(a+vec3(1,1,1)),u.x),u.y),u.z);
    }
    float shadow(vec3 q,float tilt) {
      if(shadowStep==0.)return 1.;
      vec3 st=(sunMatrix*vec4(q,1.)).xyz*.5+.5;
      if(any(lessThan(st,vec3(0.)))||any(greaterThan(st,vec3(1.))))return 1.;
      float z=st.z-shadowStep*(.15+.83*tilt);
      float coverage=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 uv=st.xy+vec2(i,j)*shadowStep;
        coverage+=step(z,texture(sunDepth,uv).r);
      }
      return coverage/9.;
    }
    vec3 film(vec3 c){
      c=max(vec3(0.),c*exposure);
      return pow(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2));
    }
    void detail(inout vec3 color,inout vec3 N,inout float roughness,inout float emission,vec3 world) {
      ${cfg.surface || ''}
    }
    void main(){
      vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
      vec3 V=normalize(mix(eye-renderPosition,-forward,parallel));
      vec3 color=paint.rgb;
      float rough=paint.a,metal=surface.x,emit=surface.y;
      if(clay>.5) {
        color=vec3(.71,.70,.67);rough=.91;metal=0.;emit=0.;
      } else {
        if(surface.z>.001) {
          vec3 uv=local;
          if(surface.w>1.5) uv*=vec3(.42,7.,9.);
          float pattern=noise(uv*5.27)*.59+noise(uv*21.)*.28+noise(uv*92.)*.13;
          if(surface.w>2.5)pattern=.4+.23*sin(uv.y*227.+pattern*6.);
          else if(surface.w>1.5)pattern=.47*pattern+.24+.21*sin(uv.y*8.+pattern*14.);
          color*=1.+surface.z*1.3*(pattern-.5);
          rough+=surface.z*.42*(pattern-.5);
        }
        detail(color,N,rough,emit,renderPosition+worldOffset);
        N=normalize(N);
      }
      color=pow(max(color,vec3(0.)),vec3(2.2));
      rough=clamp(rough,.09,1.);
      float NL=clamp(dot(N,sun),0.,1.), NV=clamp(dot(N,V),.001,1.);
      float vis=shadow(renderPosition,1.-NL);
      vec3 H=normalize(sun+V+vec3(.00001));
      float NH=max(0.,dot(N,H)),VH=clamp(dot(V,H),0.,1.);
      vec3 f0=mix(vec3(.04),color,metal);
      vec3 F=f0+(1.-f0)*pow(1.-VH,5.);
      float a=rough*rough, d=1.+NH*NH*(a*a-1.);
      float D=a*a/max(.00001,3.14159*d*d);
      float k=(rough+1.)*(rough+1.)/8.;
      float G=.25/((NL*(1.-k)+k)*(NV*(1.-k)+k));
      vec3 reflected=reflect(-V,N);
      vec3 env=mix(vec3(.15,.135,.12),vec3(.93,1.,1.18),smoothstep(-.6,.95,reflected.z));
      float strip=smoothstep(.98-rough*.44,.999,abs(dot(reflected,normalize(vec3(-.57,.64,.54)))));
      env+=strip*vec3(1.68,1.82,1.95)*(1.17-rough);
      vec3 sky=mix(vec3(.39,.35,.31),vec3(.9,.95,1.06),.5+.5*N.z);
      vec3 diffuse=color*(1.-metal);
      vec3 direct=(diffuse*(1.-F)+D*G*F)*solar*intensity*NL*vis;
      vec3 indirect=ambient*(diffuse*sky+env*(f0+(1.-f0)*pow(1.-NV,4.)*(1.-rough*.67)));
      pixel=vec4(film(direct+indirect+color*emit),1.);
    }
  `
  );
  const composite = program(
    `
    out vec2 uv;
    void main(){
      uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(2.*uv-1.,0.,1.);
    }`,
    `
    in vec2 uv;
    uniform highp sampler2D colors,depths;
    uniform vec3 sky,horizon,depthInfo;
    uniform float stepWorld;
    out vec4 pixel;
    void main(){
      vec4 c=texture(colors,uv);
      vec3 paper=mix(horizon,sky,smoothstep(.0,1.,uv.y));
      paper*=1.-.15*dot(uv-.5,uv-.5);
      float ao=0.;
      if (c.a>.98) {
        vec2 px=1./vec2(textureSize(colors,0));
        float z=texture(depths,uv).r;
        // Depth-buffer values vary linearly across a projected plane. Convert
        // their differences to pixel units at the center of the footprint.
        float near=depthInfo.x,far=depthInfo.y;
        float scale=(far-near)/stepWorld;
        if(depthInfo.z==0.)scale/=mix(far,near,z);
        // A dense 5x5 footprint keeps narrow features from leaving offset copies.
        // Opposite slopes cancel on a plane. Reject the pair across depth breaks.
        for(int y=0;y<=2;y++)for(int x=-2;x<=2;x++){
          if(y==0 && x<=0)continue;
          vec2 offset=vec2(x,y);
          float r2=dot(offset,offset);
          vec2 t=offset*px;
          vec2 dz=z-vec2(texture(depths,uv+t).r,texture(depths,uv-t).r);
          // Ignore rounding of the three 24-bit depths on nearly flat faces.
          float bend=smoothstep(2.,4.,(dz.x+dz.y)*16777215.);
          vec2 d=dz*scale;
          float contact=1.-smoothstep(4.,12.,max(abs(d.x),abs(d.y)));
          vec2 slope=d*inversesqrt(d*d+r2);
          ao+=max(0.,slope.x+slope.y-.04)*bend*contact*(1.-r2/9.);
        }
      }
      // Resolved MSAA color is premultiplied by coverage on a transparent canvas.
      vec3 shaded=c.rgb*(1.-min(.32,ao*.05));
      pixel=${transparent ? 'vec4(shaded,c.a)' : 'vec4(shaded+paper*(1.-c.a),1.)'};
    }
  `
  );
  function buffer(type, data, usage) {
    const b = gl.createBuffer();
    gl.bindBuffer(type, b);
    gl.bufferData(type, data, usage);
    return b;
  }
  function attribute(i, n, stride, offset, divisor = 0) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(i, divisor);
  }
  // Batch by mesh and shadow policy. A new finish or transform needs no geometry upload.
  const batches = [];
  for (const cast of [true, false]) {
    const grouped = new Map();
    for (const n of scene.draws)
      if (n.cast === cast) {
        if (!grouped.has(n.mesh)) grouped.set(n.mesh, []);
        grouped.get(n.mesh).push(n);
      }
    for (const [mesh, nodes] of grouped) {
      const vao = gl.createVertexArray(),
        stride = 25;
      gl.bindVertexArray(vao);
      buffer(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      attribute(0, 3, 6, 0);
      attribute(1, 3, 6, 3);
      buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      const data = new Float32Array(nodes.length * stride);
      const instances = buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      for (let k = 0; k < 6; k++) attribute(2 + k, 4, stride, k * 4, 1);
      attribute(8, 1, stride, 24, 1);
      gl.bindVertexArray(null);
      batches.push({
        cast,
        mesh,
        vao,
        count: 0,
        fill() {
          this.count = 0;
          for (const n of nodes)
            if (n.shown) {
              const m = n.mat,
                i = this.count++ * stride;
              data.set(n.world, i);
              data.set(m.rgb, i + 16);
              data[i + 19] = m.roughness;
              data[i + 20] = m.metal;
              data[i + 21] = m.emit;
              data[i + 22] = m.grain;
              data[i + 23] = ['plain', 'stone', 'wood', 'brushed'].indexOf(m.pattern);
              data[i + 24] = n.tag;
            }
          gl.bindBuffer(gl.ARRAY_BUFFER, instances);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.count * stride);
        },
      });
    }
  }
  function draw(shadow) {
    for (const b of batches)
      if (b.count && (!shadow || b.cast)) {
        if (b.mesh.open) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);
        gl.bindVertexArray(b.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, b.mesh.indices.length, gl.UNSIGNED_INT, 0, b.count);
      }
    gl.bindVertexArray(null);
    gl.disable(gl.CULL_FACE);
  }
  function texture(w, h, depth) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, depth ? gl.DEPTH_COMPONENT24 : gl.RGBA8, w, h);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    return t;
  }
  function target(w, h, samples = 0, sun = false) {
    const fb = gl.createFramebuffer(),
      textures = [],
      buffers = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    function attach(point, depth) {
      if (samples) {
        const rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorageMultisample(
          gl.RENDERBUFFER,
          samples,
          depth ? gl.DEPTH_COMPONENT24 : gl.RGBA8,
          w,
          h
        );
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, rb);
        buffers.push(rb);
      } else {
        const t = texture(w, h, depth);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, t, 0);
        textures.push(t);
        return t;
      }
    }
    if (sun) {
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }
    const depth = attach(gl.DEPTH_ATTACHMENT, true),
      color = sun ? null : attach(gl.COLOR_ATTACHMENT0, false);
    M.requireThat(
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE,
      'Unable to allocate a render target at ' + w + ' x ' + h
    );
    return {
      fb,
      w,
      h,
      depth,
      color,
      bind() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.viewport(0, 0, w, h);
      },
      release() {
        textures.forEach((t) => gl.deleteTexture(t));
        buffers.forEach((b) => gl.deleteRenderbuffer(b));
        gl.deleteFramebuffer(fb);
      },
    };
  }
  const sun = M.unit(cfg.sun),
    shadowSize = Math.min(cfg.shadows || 1, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const shadow = target(shadowSize, shadowSize, 0, true);
  const depthSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES);
  const commonSamples = Array.from(
    gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES)
  ).filter((n) => depthSamples.includes(n) && n <= 4);
  let initial = true,
    screen,
    ms,
    tmpRevision = -1,
    solarMatrix;
  function render(cam, seconds, clay = false) {
    const w = canvas.width,
      h = canvas.height;
    if (screen?.w !== w || screen?.h !== h) {
      screen?.release();
      ms?.release();
      screen = target(w, h);
      const samples = Math.max(0, ...commonSamples.filter((n) => n <= (w * h > 5000000 ? 2 : 4)));
      ms = samples ? target(w, h, samples) : null;
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    scene.update();
    if (initial || tmpRevision !== scene.revision) {
      initial = false;
      tmpRevision = scene.revision;
      for (const b of batches) b.fill();
      const bounds = scene.initial;
      const radius = cfg.shadowRadius || bounds.radius * 1.11;
      const lightCamera = M.camera(
        {
          target: cfg.shadowCenter || bounds.center,
          span: 2 * radius,
          yaw: Math.atan2(sun[0], -sun[1]) / M.DEG,
          pitch: Math.asin(sun[2]) / M.DEG,
          distance: 2 * radius,
          near: radius * 0.25,
          far: radius * 3.75,
        },
        shadowSize,
        shadowSize
      );
      solarMatrix = lightCamera.matrix;
      shadow.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      if (cfg.shadows) {
        shadowShader.use().mat('sunMatrix', solarMatrix);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.1, 1);
        draw(true);
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
    }
    (ms || screen).bind();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const p = litShader.use();
    p.mat('projection', cam.matrix);
    p.mat('sunMatrix', solarMatrix);
    p.vec('eye', cam.eye);
    p.vec('worldOffset', origin);
    p.vec('sun', sun);
    p.vec('solar', scene.color(cfg.light));
    p.vec('forward', cam.forward);
    p.num('parallel', Number(cam.ortho));
    p.num('shadowStep', cfg.shadows ? 1 / shadowSize : 0);
    p.sampler('sunDepth', shadow.depth, 0);
    p.num('seconds', seconds);
    p.num('clay', Number(clay));
    for (const key of ['ambient', 'intensity', 'exposure']) p.num(key, cfg[key]);
    draw(false);
    if (ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, screen.fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    composite.use();
    composite.sampler('colors', screen.color, 0);
    composite.sampler('depths', screen.depth, 1);
    composite.vec('sky', scene.color(cfg.sky));
    composite.vec('horizon', scene.color(cfg.horizon));
    composite.num('stepWorld', (2 * cam.sx) / w);
    composite.vec('depthInfo', [cam.near, cam.far, Number(cam.ortho)]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // A coverage count is read back only on request, never in the animation loop.
  function coverage() {
    const { w, h, fb } = screen;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    const rgba = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    let x0 = w,
      x1 = -1,
      y0 = h,
      y1 = -1,
      pixels = 0;
    for (let i = 0; i < w * h; i++)
      if (rgba[i * 4 + 3]) {
        const x = i % w,
          y = h - 1 - Math.floor(i / w);
        x0 = Math.min(x, x0);
        x1 = Math.max(x, x1);
        y0 = Math.min(y, y0);
        y1 = Math.max(y, y1);
        pixels++;
      }
    return { w, h, pixels, box: pixels ? [x0, y0, x1, y1] : null };
  }
  return { render, gl, coverage, batches: batches.length };
}
