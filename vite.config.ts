import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Logseq loads dist/index.html from disk: asset paths must be relative
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    // Readable output while developing, so stack traces in the Logseq console make sense
    minify: mode !== 'development',
    sourcemap: mode === 'development' ? 'inline' : false,
  },
}));
