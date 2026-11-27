import assert from 'node:assert/strict';
import test from 'node:test';
import { highlightJson } from '../public/js/json-viewer.js';

test('JSON highlighting wraps keys, strings, numbers and literals', () => {
  const html = highlightJson('{"city":"Mumbai","temp":25.4,"ok":true,"none":null}');
  assert.match(html, /class="json-key"/);
  assert.match(html, /class="json-string"/);
  assert.match(html, /class="json-number"/);
  assert.match(html, /class="json-literal"/);
  assert.match(html, /&quot;Mumbai&quot;/);
  assert.match(html, />25.4</);
});

test('JSON highlighting escapes untrusted response text', () => {
  const html = highlightJson('{"note":"<img src=x onerror=alert(1)>"}');
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('JSON highlighting preserves whitespace and braces', () => {
  const formatted = '{\n  "a": 1\n}';
  const html = highlightJson(formatted);
  assert.ok(html.includes('\n  '));
  assert.ok(html.startsWith('{'));
  assert.ok(html.endsWith('}'));
});
