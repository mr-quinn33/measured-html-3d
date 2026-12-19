# How a design reaches the viewer

EN / [zh-CN](README.zh-CN.md)

A trusted design runs during construction in Node and again when a browser
opens the standalone page. The GLB writer captures one pose. The camera solver
can work separately from the design.

```text
landmarks.json -> fit -> camera settings -> design.js
                                               |
                                       scene construction
                                      /        |         \
                              check report   build      glb
                                               |          |
                           extract <- offline HTML     static model
                                               |
                                     WebGL 2 + controls
```

For [registered exports](../../skills/build-html-3d/references/exports.md), `views` and `maps` freeze a scene once. The CPU rasterizer shares pixel-center hits across numeric maps. Vector drawings clip mesh edges against projected triangles. Headless WebGL uses the same pose and camera basis with centered transforms for precision. Only the export commands load these modules.

## Glossary

- **Local frame** means coordinates relative to the parent. The **pivot** is the local origin, fixed during local rotation.
- **World frame** includes the chain of parent transforms. Positive Z is up in the scene.
- **Pose** describes a part at one instant. **Mesh** describes its vertices and triangle indices.
- **Landmark** pairs a world point with an image pixel. A **holdout** measures error without driving the fit.
- **Audit** rebuilds the template for comparison. It cannot establish trust in executable code.

[Build a lamp](../start/README.md) · [Diagnose a problem](../faq/README.md) · [Compatibility](../compatibility/README.md)
