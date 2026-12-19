s.set({ title: 'wedge', metresPerUnit: 0.01 });
s.extrude('ramp', [[0, 0], [8, 0], [0, 4]], 0, 3, '#3b8294');
s.box('mark', [1, 2, 3.5], [1, 1, 1], '#f38229');
