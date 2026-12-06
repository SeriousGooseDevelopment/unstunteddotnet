// Regenerate minified assets after editing the readable source in public/assets.
// Usage:  npm install  &&  npm run build   (then deploy)
import { build } from 'esbuild';
import { readdirSync } from 'node:fs';
const minifyDir = async (dir, ext) => {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.' + ext) && !f.endsWith('.min.' + ext))) {
    await build({ entryPoints: [dir + '/' + f], outfile: dir + '/' + f.replace('.' + ext, '.min.' + ext),
      minify: true, target: 'es2019', legalComments: 'none', logLevel: 'error' });
  }
};
await minifyDir('public/assets/js', 'js');
await minifyDir('public/assets/css', 'css');
console.log('✓ minified .min.js / .min.css written');
