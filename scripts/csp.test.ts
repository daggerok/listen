/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cspFor, inlineScriptHashes, withCsp } from './csp';

const html = readFileSync(join(__dirname, '..', 'src', 'index.html'), 'utf8');

test('the one inline script (theme boot) is allowed by its hash; nothing reaches another site', () => {
  const body = /<script id="theme-boot">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
  const hash = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;
  expect(inlineScriptHashes(html)).toEqual([hash]);
  const csp = cspFor(html);
  expect(csp).toContain(`script-src 'self' ${hash}`);
  expect(csp).toContain("connect-src 'self';");
  expect(csp).not.toMatch(/https?:|unsafe-eval/);
});

test('the meta goes right after the charset; a page without one fails the build', () => {
  const out = withCsp(html);
  expect(out.indexOf('Content-Security-Policy')).toBeGreaterThan(out.indexOf('charset'));
  expect(out.indexOf('Content-Security-Policy')).toBeLessThan(out.indexOf('<title>'));
  expect(() => withCsp('<html><head><title>x</title></head></html>')).toThrow('CSP');
});
