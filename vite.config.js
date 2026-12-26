import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// Ships the sheets as lossless WebP. The PNGs in src/art stay the source for the atlas tools and the dev server.
function losslessWebp() {
  return {
    name: 'lossless-webp',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      const file = id.split('?')[0];
      if (!/[\\/]src[\\/]art[\\/].*\.png$/.test(file)) return null;
      const source = await sharp(file).webp({ nearLossless: true, quality: 60, effort: 6 }).toBuffer();
      const ref = this.emitFile({ type: 'asset', name: path.basename(file, '.png') + '.webp', source });
      return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
    },
  };
}

function fontLicense() {
  return {
    name: 'font-license',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'licenses/press-start-2p.txt', source: fs.readFileSync('node_modules/@fontsource/press-start-2p/LICENSE') });
    },
  };
}

export default {
  base: './', // relative URLs, so the folder works from any path
  plugins: [losslessWebp(), fontLicense()],
  build: {
    target: 'esnext',
    // The title needs its font and its button plates before anything else arrives, so they stay inside the page.
    assetsInlineLimit: (file) => /\.woff2$|plate-[a-z-]+\.webp$/.test(file),
  },
};
