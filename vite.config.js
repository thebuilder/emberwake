// Single-file friendly build: everything inlined into one JS chunk, which inline.mjs pastes into dist/emberwake.html.
export default {
  build: { target: 'esnext', assetsInlineLimit: 100000000, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } },
};
