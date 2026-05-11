import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { asciidocExportPlugin } from './asciidocExportPlugin';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), asciidocExportPlugin()],
  build: {
    cssMinify: false,
  },
  server: {
    port: 4123,
    strictPort: true,
  },
  resolve: {
    alias: {
      'asdoc-wysiwyg/style.css': path.resolve(__dirname, '../src/index.css'),
      'asdoc-wysiwyg/theme.css': path.resolve(__dirname, '../src/theme.css'),
      'asdoc-wysiwyg': path.resolve(__dirname, '../src/index.ts'),
    },
  },
});
