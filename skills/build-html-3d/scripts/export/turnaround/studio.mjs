const backgrounds = { gray: '#808080', light: '#eeeeee', dark: '#242424' };

// Fixed in world space for the entire object. The same values go into the manifest
// and the capture uniforms. Keep the object's paint, surface shader and sample time.
export function studio(background = 'gray') {
  if (typeof background !== 'string' || !Object.hasOwn(backgrounds, background))
    throw Error('Choose a neutral background: gray, light or dark.');
  return {
    background, color: backgrounds[background], colorSpace: 'sRGB',
    lighting: 'world-space white key and neutral hemispherical fill',
    sun: [-4,-6,7], light: '#ffffff', intensity: .52, ambient: .88, exposure: 1,
    shadows: 0, vignette: false, toneMapping: 'hue-preserving shoulder above 0.7 linear',
  };
}

// Specialize only the installed lighting code, before any authored material code is
// inserted. Leave the bundled viewer and the legacy HTML template byte-identical.
// Reject shader drift rather than silently falling back to mixed lighting.
export function studioRenderer(renderer) {
  const changes = [
    ['color=pow(max(color,vec3(0.)),vec3(2.2));',
      `color=max(color,vec3(0.));
      color=mix(color/12.92,pow((color+.055)/1.055,vec3(2.4)),step(vec3(.04045),color));`],
    ['return pow(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2));',
      `float peak=max(c.r,max(c.g,c.b));
      if(peak>.7) c*=(.7+.29*(1.-.29/(peak-.41)))/peak;
      return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));`],
    ['vec3(.71,.70,.67)', 'vec3(.7)'],
    ['dot(N,sun),0.,1.', '(dot(N,sun)+.25)/1.25,0.,1.'],
    ['vec3(.15,.135,.12),vec3(.93,1.,1.18)', 'vec3(.47),vec3(.99)'],
    ['vec3(1.68,1.82,1.95)', 'vec3(.48)'],
    ['vec3(.39,.35,.31),vec3(.9,.95,1.06)', 'vec3(.73),vec3(.95)'],
    ['D*G*F', 'D*G/(1.+.45*D*G)*F'],
  ];
  for (const [from, to] of changes) {
    if (!renderer.includes(from) || renderer.indexOf(from) !== renderer.lastIndexOf(from))
      throw Error('Incompatible studio shader. Restore the matching viewer and export modules.');
    renderer = renderer.replace(from, to);
  }
  return renderer;
}
