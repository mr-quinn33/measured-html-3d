s.set({ title: 'hinge', metresPerUnit: 0.01 });
s.group('base', { at: [2, -3, 1] }, () => {
  s.box('post', [4, 0, 2], [2, 1, 4], '#804723');
  s.group('pivot', { at: [1, 2, 2], turn: [0, 0, 90] }, () => {
    s.box('arm', [0, -3, 0], [1, 6, 1], '#bebfba');
    s.box('hidden', [10, 10, 10], [1, 1, 1], '#fea431', { visible: false });
  });
});
