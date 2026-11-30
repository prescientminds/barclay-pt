import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readdirSync } from 'node:fs';
const issues = Object.fromEntries(readdirSync(resolve(__dirname, 'issues')).filter((f) => f.endsWith('.html')).map((f) => ['issues/' + f.replace('.html', ''), resolve(__dirname, 'issues', f)]));
export default defineConfig({ base: './', server: { port: 5179, strictPort: true }, build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), ...issues } } } });
