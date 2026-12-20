# First run outside the installation

Use the folder containing the selected SKILL.md as the absolute skill root. Keep the working directory in the user's writable project, even when it starts empty. Quote both script and project paths. These commands use PowerShell and a variable named $SkillDir for that root.

```powershell
$cli = Join-Path $SkillDir 'scripts/html3d.mjs'
node "$cli" doctor
node "$cli" init "design.js"
```

Node 20 or later is enough for authoring. If layout fails, locate the complete extracted folder containing scripts and assets. If write access fails, switch to the authorized project. Choose a new source name for a new design. For an edit, preserve and recover the existing work first.

Replace the starter geometry, actions and checks with the requested design. Review executable source before using it. The builder checks geometry and runs the scene tests. Use `node "$cli" check "design.js"` to diagnose a problem without creating output. Stop on a failed command and address the reported problem.

```powershell
node "$cli" build "design.js" "scene.html"
node "$cli" audit "scene.html"
```

Open a renamed copy alone in an offline WebGL 2 browser. A local Playwright driver and Chromium can automate part of this review.

```powershell
node "$cli" doctor --full
node (Join-Path $SkillDir 'scripts/preview.mjs') "scene.html" "new-captures"
```

Use a fresh capture directory. Inspect the images and independently operate the requested control. If the optional probe fails, use a local browser directly when possible. With no browser, deliver the audited page and identify rendering and interactions as unverified. Viewing needs no Node installation, account or server.
