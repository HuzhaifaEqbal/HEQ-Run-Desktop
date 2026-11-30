import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import path from 'node:path';

// The studio draws its preview with the same engine, templates and drawing library as the render,
// straight from the HEQ Run motion package (see scripts/motion-dir.cjs).
const motionDir: string = createRequire(import.meta.url)('./scripts/motion-dir.cjs')();

// Relative paths, because Electron loads the built page straight from disk.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@motion': path.join(motionDir, 'src'),
      '@motion-templates': path.join(motionDir, 'templates'),
    },
    // One React for the app and the engine code that comes from the motion package.
    dedupe: ['react', 'react-dom'],
  },
  server: { fs: { allow: [path.resolve(__dirname), motionDir] } },
});
