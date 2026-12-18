import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('./vault/', import.meta.url).pathname;

/** The fixture vault as { 'vault-relative/path': text }. */
export function loadVault(): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else out[relative(ROOT, p)] = readFileSync(p, 'utf8');
    }
  };
  walk(ROOT);
  return out;
}
