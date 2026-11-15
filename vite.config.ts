import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative paths, because Electron loads the built page straight from disk.
export default defineConfig({ base: './', plugins: [react()] });
