import assert from 'node:assert/strict';
import { diagnose } from '../../../skills/build-html-3d/scripts/doctor.mjs';
assert.ok((await diagnose()).ok);
const report = await diagnose({browser:'missing-private-path',directory:'missing-private-path'});
assert.equal(report.ok,false);
assert.deepEqual(report.checks.filter(c=>!c.ok).map(c=>c.code),['WRITE','BROWSER']);
assert.ok(!JSON.stringify(report).includes('missing-private-path'));
process.env.HTML3D_PLAYWRIGHT = 'missing-private-driver';
assert.equal((await diagnose({full:true})).checks.at(-1).code,'DRIVER');
