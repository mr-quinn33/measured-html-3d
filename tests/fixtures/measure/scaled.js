s.set({ title: 'scaled', metresPerUnit: 0.01 });
s.extrude('slope', [[0, 0], [4, 0], [0, 4]], 0, 2, '#ab4560', {
  at: [1, 2, 3],
  scale: [2, 0.5, 1.5],
});
