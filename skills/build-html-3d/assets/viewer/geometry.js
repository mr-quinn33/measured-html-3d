// Indexed construction meshes retain shared edges. GPU vertices split only at hard creases.
const Geometry = (() => {
  const { plus, minus, times, length, dot, cross, unit, vec, basis, requireThat: ok } = M;
  const TAU = Math.PI * 2;
  function count(n) {
    ok(Number.isInteger(n) && n >= 3, 'A radial section needs at least three segments');
    return n;
  }
  function positive(x, name = 'Dimension') {
    ok(Number.isFinite(x) && x > 0, name + ' must be positive');
    return x;
  }
  function fan(faces, ring) {
    for (let i = 2; i < ring.length; i++) faces.push([ring[0], ring[i - 1], ring[i]]);
  }
  function bridge(faces, lower, upper) {
    const n = Math.max(lower.length, upper.length);
    for (let j = 0; j < n; ++j) {
      const k = (j + 1) % n;
      if (lower.length === 1) faces.push([lower[0], upper[k], upper[j]]);
      else if (upper.length === 1) faces.push([lower[j], lower[k], upper[0]]);
      else fan(faces, [lower[j], lower[k], upper[k], upper[j]]);
    }
  }
  function box(size, bevel = 0) {
    const h = vec(size, 'box size').map((x) => positive(x) / 2);
    ok(
      bevel >= 0 && Number.isFinite(bevel) && bevel < Math.min(...h),
      'Bevel must fit inside every half extent'
    );
    const vertices = [],
      faces = [],
      signs = [-1, 1];
    const inner = h.map((x) => x - bevel);
    for (const u of signs)
      for (const v of signs)
        for (const w of signs) {
          const corner = [u, v, w];
          for (let axis = 0; axis < (bevel ? 3 : 1); ++axis)
            vertices.push(corner.map((x, i) => x * (i === axis ? h[i] : inner[i])));
        }
    // The support planes cut six broad faces, twelve edge strips and eight corner facets.
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++) {
          const n = [a, b, c],
            dim = dot(n, n);
          if (!dim || (!bevel && dim !== 1)) continue;
          const peak = dot(n.map(Math.abs), inner) + bevel;
          const ids = vertices
            .map((_, i) => i)
            .filter((i) => Math.abs(dot(n, vertices[i]) - peak) < 1e-10 * Math.max(...h));
          const center = times(
            ids.reduce((sum, i) => plus(sum, vertices[i]), [0, 0, 0]),
            1 / ids.length
          );
          const [x, y] = basis(n);
          function angle(i) {
            const d = minus(vertices[i], center);
            return Math.atan2(dot(d, y), dot(d, x));
          }
          fan(
            faces,
            ids.sort((i, j) => angle(i) - angle(j))
          );
        }
    return { vertices, faces };
  }
  function lathe(profile, segments = 32, closed = false) {
    count(segments);
    ok(profile.length >= (closed ? 3 : 2), 'Too few lathe rings');
    const vertices = [],
      faces = [];
    const rings = profile.map((step, i) => {
      const [r, z] = vec(step, '[radius, height]', 2);
      ok(
        r > 0 || (r === 0 && !closed && (i === 0 || i === profile.length - 1)),
        'Only an end pole can have zero radius'
      );
      if (!r) return [vertices.push([0, 0, z]) - 1];
      return Array.from({ length: segments }, (_, j) => {
        const a = (TAU * j) / segments;
        return vertices.push([r * Math.cos(a), r * Math.sin(a), z]) - 1;
      });
    });
    for (let i = 1; i < rings.length; i++) bridge(faces, rings[i - 1], rings[i]);
    if (closed) bridge(faces, rings.at(-1), rings[0]);
    else {
      fan(faces, [...rings[0]].reverse());
      fan(faces, rings.at(-1));
    }
    return { vertices, faces };
  }
  function sphere(segments = 24, rows = 12) {
    count(rows);
    const p = Array.from({ length: rows + 1 }, (_, i) => {
      const a = (Math.PI * i) / rows;
      return [i === 0 || i === rows ? 0 : Math.sin(a), -Math.cos(a)];
    });
    return lathe(p, segments);
  }
  function ring(radius, tube, segments = 48, sides = 10) {
    ok(positive(tube) < positive(radius), 'Ring radius must exceed its tube radius');
    const p = Array.from({ length: count(sides) }, (_, i) => {
      const a = (TAU * i) / sides;
      return [radius + tube * Math.cos(a), tube * Math.sin(a)];
    });
    return lathe(p, segments, true);
  }
  function sweep(points, radii, segments = 10) {
    count(segments);
    ok(points.length >= 2, 'A path needs at least two points');
    points.forEach((p) => vec(p));
    const widths = Array.isArray(radii) ? radii : points.map(() => radii);
    ok(widths.length === points.length, 'Provide one radius per path point');
    const legs = points.slice(1).map((p, i) => unit(minus(p, points[i])));
    const vertices = [],
      faces = [];
    let [x] = basis(legs[0]),
      prev = legs[0];
    const rings = points.map((p, i) => {
      const r = positive(widths[i], 'Tube radius');
      const tangent =
        i === 0 ? legs[0] : i === legs.length ? legs.at(-1) : unit(plus(legs[i - 1], legs[i]));
      // Parallel transport avoids arbitrary frame flips when a cable becomes vertical.
      const bend = cross(prev, tangent),
        cos = dot(prev, tangent);
      ok(cos > -0.999999, 'Split a path at a reversal');
      x = unit(plus(plus(x, cross(bend, x)), times(cross(bend, cross(bend, x)), 1 / (1 + cos))));
      const y = unit(cross(tangent, x));
      prev = tangent;
      return Array.from({ length: segments }, (_, j) => {
        const a = (TAU * j) / segments;
        return vertices.push(plus(p, plus(times(x, r * Math.cos(a)), times(y, r * Math.sin(a))))) - 1;
      });
    });
    fan(faces, [...rings[0]].reverse());
    for (let i = 1; i < rings.length; i++) bridge(faces, rings[i - 1], rings[i]);
    fan(faces, rings.at(-1));
    return { vertices, faces };
  }
  // Ear clipping for one simple outline. Holes require a custom mesh.
  function extrude(outline, bottom, top) {
    ok(Number.isFinite(bottom) && top > bottom && outline.length >= 3, 'Invalid extrusion');
    const p = outline.map((q) => vec(q, 'outline point', 2)),
      n = p.length;
    function turn(a, b, c) {
      return (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
    }
    const area = p.slice(2).reduce((v, _, i) => v + turn(0, i + 1, i + 2), 0);
    if (area < 0) p.reverse();
    const eps = 1e-11 * Math.abs(area);
    ok(Math.abs(area) > 0, 'Extrusion has no signed area');
    for (let j = 0; j < n; ++j) {
      const b = (j + 1) % n;
      ok(Math.abs(turn(j, b, (j + 2) % n)) > eps, 'Remove duplicate or collinear outline points');
      for (let k = j + 2; k < n; ++k) {
        const d = (k + 1) % n;
        if (d === j) continue;
        const crosses = turn(j, b, k) * turn(j, b, d) <= 0 && turn(k, d, j) * turn(k, d, b) <= 0;
        const separate = [0, 1].some(
          (i) =>
            Math.max(p[j][i], p[b][i]) < Math.min(p[k][i], p[d][i]) ||
            Math.max(p[k][i], p[d][i]) < Math.min(p[j][i], p[b][i])
        );
        ok(!crosses || separate, 'Self-intersecting outline');
      }
    }
    const vertices = [bottom, top].flatMap((z) => p.map(([x, y]) => [x, y, z]));
    const ids = p.map((_, i) => i),
      faces = [];
    bridge(
      faces,
      ids,
      ids.map((i) => i + n)
    );
    while (ids.length > 2) {
      let cut = false;
      for (let i = 0; i < ids.length; i++) {
        const a = ids.at(i - 1),
          b = ids[i],
          c = ids[(i + 1) % ids.length];
        if (turn(a, b, c) <= eps) continue;
        const inside = ids.some(
          (j) =>
            j !== a &&
            j !== b &&
            j !== c &&
            turn(a, b, j) >= -eps &&
            turn(b, c, j) >= -eps &&
            turn(c, a, j) >= -eps
        );
        if (inside) continue;
        faces.push([c, b, a], [a + n, b + n, c + n]);
        ids.splice(i, 1);
        cut = true;
        break;
      }
      ok(cut, 'Unable to triangulate the outline');
    }
    return { vertices, faces };
  }
  // Verify oriented edges and each connected shell before splitting render normals.
  function prepare(shape, { open = false, crease = 0 } = {}) {
    const vertices = shape.vertices.map((v) => vec(v).slice()),
      faces = shape.faces.map((f) => f.slice());
    ok(faces.length > 0, 'Mesh needs triangles');
    ok(
      Number.isFinite(crease) && crease >= 0 && crease <= 180,
      'Crease angle must be 0 to 180 degrees'
    );
    const edges = new Map(),
      incident = vertices.map(() => []),
      neighbors = faces.map(() => []);
    for (const [i, f] of faces.entries()) {
      ok(
        f.length === 3 && f.every((j) => Number.isInteger(j) && j >= 0 && j < vertices.length),
        'Invalid triangle index'
      );
      const [a, b, c] = f.map((j) => vertices[j]);
      const u = minus(b, a),
        v = minus(c, a);
      ok(length(cross(u, v)) > 1e-11 * length(u) * length(v), 'Degenerate triangle ' + i);
      for (let k = 0; k < 3; k++) {
        const j = f[k],
          end = f[(k + 1) % 3],
          key = Math.min(j, end) * vertices.length + Math.max(j, end);
        incident[j].push(i);
        const old = edges.get(key);
        if (!old) edges.set(key, { from: j, face: i, paired: false });
        else {
          ok(
            !old.paired && old.from === end,
            'Non-manifold edge or inconsistent winding at triangle ' + i
          );
          old.paired = true;
          neighbors[i].push(old.face);
          neighbors[old.face].push(i);
        }
      }
    }
    ok(
      incident.every((f) => f.length),
      'Remove unreferenced vertices'
    );
    if (!open) {
      for (const e of edges.values()) ok(e.paired, 'Open boundary on a solid at triangle ' + e.face);
      const seen = new Set();
      for (let start = 0; start < faces.length; start++) {
        if (seen.has(start)) continue;
        const pending = [start],
          component = [],
          ref = vertices[faces[start][0]];
        let volume = 0;
        while (pending.length) {
          const i = pending.pop();
          if (seen.has(i)) continue;
          seen.add(i);
          component.push(i);
          const [a, b, c] = faces[i].map((j) => minus(vertices[j], ref));
          volume += dot(a, cross(b, c));
          for (const j of neighbors[i]) if (!seen.has(j)) pending.push(j);
        }
        ok(Number.isFinite(volume) && volume !== 0, 'Closed component has no volume');
        if (volume < 0) for (const i of component) faces[i].reverse();
      }
    }
    const normals = faces.map(([a, b, c]) =>
      unit(cross(minus(vertices[b], vertices[a]), minus(vertices[c], vertices[a])))
    );
    const data = [],
      indexes = [],
      packed = vertices.map(() => new Map()),
      limit = Math.cos(crease * M.DEG) - 1e-9;
    // Reuse vertices on a face or a smooth patch. Area-independent weights protect small bevels.
    for (const [i, f] of faces.entries())
      for (const j of f) {
        const n = normals[i];
        const refs = incident[j].filter((k) => dot(n, normals[k]) >= limit);
        const key = refs.join(',');
        if (!packed[j].has(key)) {
          const total = refs.reduce((v, k) => plus(v, normals[k]), [0, 0, 0]);
          packed[j].set(key, data.length / 6);
          data.push(...vertices[j], ...(length(total) > 1e-8 ? unit(total) : n));
        }
        indexes.push(packed[j].get(key));
      }
    const packedData = new Float32Array(data);
    ok(packedData.every(Number.isFinite), 'Mesh is outside float32 range');
    // Float32 conversion can merge nearby positions on large coordinates.
    const rounded = vertices.map((v) => v.map(Math.fround));
    for (const [i, j, k] of faces) {
      const u = minus(rounded[j], rounded[i]),
        v = minus(rounded[k], rounded[i]);
      ok(
        length(cross(u, v)) > 0,
        'Triangle collapsed in float32. Move geometry nearer the local origin.'
      );
    }
    return {
      vertices,
      faces,
      open,
      bounds: M.bounds(vertices),
      data: packedData,
      indices: new Uint32Array(indexes),
    };
  }
  return { box, lathe, sphere, ring, sweep, extrude, prepare, positive };
})();
