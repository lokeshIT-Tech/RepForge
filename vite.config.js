import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

// After the build, write sw.js with the exact list of built files, so the app works offline
// and every new release gets a new cache name automatically.
function serviceWorker() {
  return {
    name: 'repforge-sw',
    closeBundle() {
      const out = 'docs';
      const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);
      const files = walk(out).map(f => relative(out, f).replaceAll('\\', '/')).filter(f => f !== 'sw.js');
      const hash = createHash('sha1');
      files.forEach(f => hash.update(readFileSync(join(out, f))));
      writeFileSync(join(out, 'sw.js'), readFileSync('sw.template.js', 'utf8')
        .replace('__CACHE__', 'repforge-' + hash.digest('hex').slice(0, 8))
        .replace('__FILES__', JSON.stringify(['./', ...files])));
    },
  };
}

export default defineConfig({
  base: './',                               // works under https://<user>.github.io/RepForge/
  plugins: [react(), serviceWorker()],
  build: { outDir: 'docs', emptyOutDir: true },
});
