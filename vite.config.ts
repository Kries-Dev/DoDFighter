import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Everything in one HTML file: it can be hosted anywhere, or opened from a link.
export default defineConfig({ base: './', plugins: [viteSingleFile()], assetsInclude: ['**/*.glb'], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 }, test: { include: ['test/**/*.test.ts'] } } as never);
