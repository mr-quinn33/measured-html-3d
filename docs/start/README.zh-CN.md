# 制作可调节的台灯

[EN](README.md) / zh-CN

在仓库根目录使用 Node 20 或更高版本。场景会作为 JavaScript 执行，请先审查代码。
新建练习目录。如果目录已经存在，请在全文中统一改用其他目录名。

```sh
node -e "require('node:fs').mkdirSync('proof/lamp-study',{recursive:true})"
```

将以下代码保存为 `proof/lamp-study/lamp.js`。每个单位代表一厘米。
灯臂绕离地 26 厘米的销轴转动。灯臂各部件的坐标均以铰链为原点。

```js
s.set({ title: 'Lamp', metresPerUnit: 0.01 });
s.box('foot', [0,0,1], [22,16,2], '#24586b');
s.rod('post', [0,0,2], [0,0,26], 1, '#dba95f');
s.rod('pin', [0,-2,26], [0,2,26], 1.5, '#24586b');
s.group('hinge', { at: [0,0,26] }, () => {
  s.rod('arm', [0,0,0], [16,0,0], 0.8, '#dba95f');
  s.rod('shade', [16,0,-6], [16,0,0], 5, '#d76039', { end: 2 });
});
const tilt = angle => s.pose('hinge', { turn: [0,angle,0] });
s.action('Tilt', () => tilt(30));
s.action('Reset arm', () => tilt(0));
s.view('side', 'Side', { yaw: 0, pitch: 0, span: 'auto', padding: 1.5 });
s.test('Fixed pivot', () => {
  try {
    for (const angle of [0,30]) {
      tilt(angle);
      const [x,y,z] = s.point('hinge');
      s.expect(Math.hypot(x,y,z-26) < 1e-7, 'Pivot moved');
      s.expect(s.bounds('shade').lo[2] > s.bounds('foot').hi[2], 'Shade too low');
    }
  } finally {
    tilt(0);
  }
});
```

依次执行以下命令。遇到错误时请先停止。

```sh
node skills/build-html-3d/scripts/html3d.mjs check proof/lamp-study/lamp.js
node skills/build-html-3d/scripts/html3d.mjs build proof/lamp-study/lamp.js proof/lamp-study/lamp.html
node skills/build-html-3d/scripts/html3d.mjs audit proof/lamp-study/lamp.html
node skills/build-html-3d/scripts/html3d.mjs glb proof/lamp-study/lamp.js proof/lamp-study/lamp.glb
node skills/build-html-3d/scripts/html3d.mjs extract proof/lamp-study/lamp.html proof/lamp-study/back.js
node skills/build-html-3d/scripts/html3d.mjs check proof/lamp-study/back.js
```

两次检查的 `passed` 列表中都应包含 `Fixed pivot`。测试只检查 0° 和 30° 两个角度下的铰链位置和灯罩间隙。
在副本中将铰链高度改为 25，应看到 `Pivot moved`。恢复为 26 后再次检查。

在支持 WebGL 2 的浏览器中离线打开 `proof/lamp-study/lamp.html`。依次点击 **Tilt** 和 **Reset arm**。
灯臂应先下降再复位，销轴保持不动。测试结束时会恢复初始姿态，因此 lamp.glb 中的灯臂保持水平。
根节点把厘米换算成米，并将向上轴从 Z 转换为 Y。导入后请核对转轴高度是否为 0.26 米。
GLB 不含控制按钮和动画。保留 HTML 和恢复出的 back.js 以便编辑。提取操作不包含参考图。

## 选择示例

[入门](../../examples/starter.html)展示摆锤运动。
[风扇](../../examples/fan.html)结合自定义扇叶与转速控制。
[岬角](../../examples/headland.html)演示地形光照。
[星仪](../../examples/orrery.html)展示多层嵌套运动。
[信号](../../examples/signal.html)呈现模拟测量数据。
[电路](../../examples/relay.html)演示解谜交互。
请先下载可信的页面再打开。

参阅[架构](../architecture/README.zh-CN.md)、[故障排查](../faq/README.zh-CN.md)和[首次贡献练习（英文）](../../CONTRIBUTING.md)。
每次修改面向用户的功能时，请在同一次提交中同步更新英文和简体中文入门指南。
确保步骤、警告、示例、链接和图像说明一致。分别测试两套命令，并注明尚未完成的翻译审校。
