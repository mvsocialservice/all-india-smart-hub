import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const match = html.match(/<script>([\\s\\S]*?)<\\/script>/);
assert.ok(match, 'index.html must contain its editor script');
const js = match[1];
assert.doesNotThrow(() => new Function(js), 'editor JavaScript must parse');

const markup = html.slice(0, html.indexOf('<script>'));
const ids = [...markup.matchAll(/\\bid=["']([^"']+)["']/g)].map(m => m[1]);
const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
assert.deepEqual([...new Set(duplicates)], [], 'static HTML IDs must be unique');

const idSet = new Set(ids);
const refs = [...js.matchAll(/\\$\\(['"]([^'"]+)['"]\\)/g)].map(m => m[1]);
const missing = [...new Set(refs.filter(id => !idSet.has(id) && !['specialToolControl','clipList'].includes(id)))];
assert.deepEqual(missing, [], 'all direct DOM references must exist in the page');

const toolButtons = [...markup.matchAll(/data-tool=["']([^"']+)["']/g)].map(m => m[1]);
assert.ok(toolButtons.length >= 30, 'editor toolbar should expose the full tool set');
assert.ok(js.includes("document.querySelectorAll('.tool').forEach"), 'editor tool buttons must have a click handler');
assert.ok(js.includes('renderFullTimelineExport'), 'timeline export handler must be present');
assert.ok(js.includes('function drawClipList'), 'timeline thumbnail renderer must be present');
assert.ok(js.includes('function getVisualAtTime'), 'keyframe interpolation must be present');
assert.ok(js.includes('function drawPreviewMosaic'), 'mosaic preview handler must be present');
assert.ok(js.includes('function drawPreviewMagnifier'), 'magnifier preview handler must be present');

console.log('Premium Edit static smoke checks passed.');
console.log(`Checked ${toolButtons.length} editor tool buttons and ${refs.length} DOM references.`);
