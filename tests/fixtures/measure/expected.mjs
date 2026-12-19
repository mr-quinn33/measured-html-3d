// Independent measurements in centimetres. Each solid is a convex XY footprint
// (counterclockwise) between two Z planes. Coordinates already include all poses.
function box(id, x, y, z, X, Y, Z) {
  return [id, [[x, y], [X, y], [X, Y], [x, Y]], z, Z];
}

const wire = Array.from({ length: 16 }, (_, i) => [
  0.05 + 0.05 * Math.cos(i * Math.PI / 8),
  -1 + 0.05 * Math.sin(i * Math.PI / 8),
]);

export const cases = {
  wedge: [
    ['ramp', [[0, 0], [8, 0], [0, 4]], 0, 3],
    box('mark', 0.5, 1.5, 3, 1.5, 2.5, 4),
  ],
  ruler: [
    box('rule', 0, 0, 0, 20, 2, 1),
    box('tick5', 4.875, 0, 1, 5.125, 2, 1.25),
    box('tick10', 9.875, 0, 1, 10.125, 2, 1.25),
    box('tick15', 14.875, 0, 1, 15.125, 2, 1.25),
  ],
  hinge: [
    box('post', 5, -3.5, 1, 7, -2.5, 5),
    box('arm', 3, -1.5, 2.5, 9, -0.5, 3.5),
  ],
  rod: [
    box('panel', -5, -0.5, -3, 5, 0.5, 3),
    ['wire', wire, -2, 2],
  ],
  occluded: [
    box('cover', -3, -1.5, -2, 3, -0.5, 2),
    box('behind', -1.5, 0.5, -1, -0.5, 1.5, 1),
  ],
  scaled: [['slope', [[1, 2], [9, 2], [1, 4]], 3, 6]],
};

export const pivot = [3, -1, 3];

// u is right, v is UP. Compare pixel centres away from tangencies.
// null denotes background. Return the nearest world point and outward normal.
export function hit(name, view, u, v) {
  const rays = {
    front: [[u, -50, v], [0, 1, 0]],
    right: [[50, u, v], [-1, 0, 0]],
    top: [[u, v, 50], [0, 0, -1]],
  };
  const [origin, direction] = rays[view];
  let nearest = null;
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  for (const [id, footprint, low, high] of cases[name]) {
    const planes = [[[0, 0, 1], high], [[0, 0, -1], -low]];
    footprint.forEach(([x, y], i) => {
      const [X, Y] = footprint[(i + 1) % footprint.length];
      const n = [Y - y, x - X, 0];
      planes.push([n, dot(n, [x, y, 0])]);
    });
    let start = 0, end = Infinity, normal;
    for (const [n, limit] of planes) {
      const distance = limit - dot(n, origin);
      const rate = dot(n, direction);
      if (rate === 0) {
        if (distance < 0) end = -Infinity;
      } else if (rate > 0) end = Math.min(end, distance / rate);
      else if (distance / rate > start) {
        start = distance / rate;
        normal = n.map((x) => x / Math.hypot(...n));
      }
    }
    if (start <= end && (!nearest || start < nearest.t)) {
      const point = origin.map((x, i) => x + start * direction[i]);
      nearest = { id, point, normal, t: start };
    }
  }
  return nearest;
}
