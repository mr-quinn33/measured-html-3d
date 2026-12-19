// Analytic visibility of a convex planar region. Clip each potential blocker against
// the rays through the perimeter, the receiver plane and the near clipping plane.
function regionVisibility(scene, cam, points, { ignore = [], gap = 0 } = {}) {
  const { unit, minus, plus, times, dot, cross, length, transform, requireThat: ok } = M;
  scene.update();
  ok(Array.isArray(points) && points.length >= 3, 'A protected region needs at least three corners');
  points.forEach((p) => M.vec(p));
  ignore.forEach((id) => scene.node(id));
  ok(Number.isFinite(gap) && gap >= 0, 'Receiver tolerance must be nonnegative');
  const center = times(
    points.reduce((sum, p) => plus(sum, p), [0, 0, 0]),
    1 / points.length
  );
  const eps = Math.max(1e-13, M.bounds(points).radius * 1e-9);
  const corners = points.map((p) => cam.project(p));
  const inFrame = corners.every(
    ([x, y, z]) =>
      x >= 0 && x <= cam.width && y >= 0 && y <= cam.height && z >= cam.near && z <= cam.far
  );
  const start = points[0];
  let normal = unit(cross(minus(points[1], start), minus(points[2], start)));
  const facing = dot(normal, cam.ortho ? times(cam.forward, -1) : unit(minus(cam.eye, start)));
  ok(Math.abs(facing) > 1e-8, 'The protected region is edge-on');
  if (facing < 0) normal = times(normal, -1);
  ok(
    points.every((p) => Math.abs(dot(normal, minus(p, start))) < eps),
    'The protected region must be planar'
  );
  const planes = [
    [normal, dot(normal, start) + gap + eps],
    [cam.forward, dot(cam.forward, cam.eye) + cam.near],
    [times(cam.forward, -1), -dot(cam.forward, cam.eye) - cam.far],
  ];
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    const edge = minus(b, a);
    let side = unit(cross(edge, cam.ortho ? cam.forward : minus(cam.eye, a)));
    if (dot(side, minus(center, a)) < 0) side = times(side, -1);
    ok(
      points.every((p) => dot(side, minus(p, a)) >= -eps),
      'Provide a convex outline in boundary order'
    );
    planes.push([side, dot(side, a) + eps]);
  }
  function reachesBoundary(poly) {
    for (const [n, w] of planes) {
      const next = [];
      let prev = poly.at(-1),
        from = dot(n, prev) - w;
      for (const p of poly) {
        const to = dot(n, p) - w;
        if (from >= 0 !== to >= 0) next.push(plus(prev, times(minus(p, prev), from / (from - to))));
        if (to >= 0) next.push(p);
        from = to;
        prev = p;
      }
      if (next.length < 3) return false;
      poly = next;
    }
    return poly
      .slice(2)
      .some((p, i) => length(cross(minus(poly[i + 1], poly[0]), minus(p, poly[0]))) > eps * eps);
  }
  const blockers = [];
  for (const n of scene.draws) {
    if (!n.shown || ignore.some((id) => scene.inside(n, id))) continue;
    const { lo, hi } = n.box;
    const outside = planes.some(
      ([p, w]) =>
        dot(
          p,
          hi.map((v, i) => (p[i] >= 0 ? v : lo[i]))
        ) < w
    );
    if (outside) continue;
    const positions = n.mesh.vertices.map((p) => transform(n.world, p));
    if (n.mesh.faces.some((face) => reachesBoundary(face.map((i) => positions[i]))))
      blockers.push(n.id);
  }
  return { inFrame, blockers, clear: inFrame && !blockers.length };
}
