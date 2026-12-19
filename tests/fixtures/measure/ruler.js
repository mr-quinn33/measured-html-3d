s.set({ title: 'ruler', metresPerUnit: 0.01 });
s.box('rule', [10, 1, 0.5], [20, 2, 1], '#e1ca99');
for (const x of [5, 10, 15]) {
  s.box('tick' + x, [x, 1, 1.125], [0.25, 2, 0.25], '#28282c');
}
