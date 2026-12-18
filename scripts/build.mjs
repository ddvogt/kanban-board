// Builds dist/ (standalone page: one classic script, loads from file://, where ES modules are blocked),
// dist-hosted/ (the same page for the hosted mode, ADR 0003) and dist-server/server.js (the hosted process).
import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';

// the version the board shows (feature 005): a build-time constant like HOSTED, set by the release job; '' = a dev build
const VERSION = JSON.stringify(process.env.VERSION ?? '');
const css = (await Promise.all(['src/styles/tokens.css', 'src/styles/board.css'].map((f) => readFile(f, 'utf8')))).join('\n');
for (const [dir, hosted] of [['dist', false], ['dist-hosted', true]]) {
  await mkdir(dir, { recursive: true });
  await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    outfile: `${dir}/board.js`,
    legalComments: 'none',
    // a constant, not a runtime probe: the standalone page must make no request (constitution IV)
    define: { HOSTED: String(hosted), VERSION },
  });
  await writeFile(`${dir}/board.css`, css);
  await copyFile('src/index.html', `${dir}/index.html`);
}
await build({
  entryPoints: ['src/server/main.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  outfile: 'dist-server/server.js',
  legalComments: 'none',
  define: { HOSTED: 'true', VERSION },
});
