import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// No type check here: `npm run typecheck` does that. The build must fit a 512 MB heap.
// Fake mode: `npm run dev:fake` (or VITE_FAKE_API=1) answers from src/fake/data.json.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: mode === 'fake' ? { 'import.meta.env.VITE_FAKE_API': JSON.stringify('1') } : {},
  server: {
    port: Number(process.env.WEB_PORT) || 5173,
    strictPort: true,
    proxy: { '/api': process.env.API_TARGET || 'http://localhost:8080' },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 600,
  },
}));
