/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Content-Security-Policy of the built page (plan section 8, copied from mykplan-adp scripts/csp.ts): everything
// from this site only, no network to anyone else. Added to dist/index.html after the build, not in src/index.html:
// the dev server injects its own hot-reload scripts. The inline theme script is allowed by its sha256
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function inlineScriptHashes(html: string): string[] {
  const out: string[] = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push(`'sha256-${createHash('sha256').update(m[1] ?? '', 'utf8').digest('base64')}'`);
  return out;
}

export function cspFor(html: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${inlineScriptHashes(html).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
}

export function withCsp(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${cspFor(html)}">`;
  const out = html.replace(/<meta charset=["']?utf-8["']?\s*\/?>/i, (m) => `${m}${meta}`);
  // a page without its policy must not ship
  if (out === html) throw new Error('CSP: no <meta charset="utf-8"> in the built page, the policy could not be added');
  return out;
}

if (require.main === module) {
  const file = join(__dirname, '..', 'dist', 'index.html');
  writeFileSync(file, withCsp(readFileSync(file, 'utf8')));
  console.log('dist/index.html: Content-Security-Policy added');
}
