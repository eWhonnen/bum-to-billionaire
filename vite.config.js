import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'preserve-original-game',
    async generateBundle() {
      const source = await readFile(new URL('./index.html', import.meta.url));
      this.emitFile({ type: 'asset', fileName: 'index.html', source });
    },
  }],
  build: {
    rollupOptions: {
      input: fileURLToPath(new URL('./slice/index.html', import.meta.url)),
    },
  },
});
