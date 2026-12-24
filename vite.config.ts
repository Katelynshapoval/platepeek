import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { localApi, offlineApp } from './scripts/vite-plugins.js';

// The built app is previewed with the same security headers as online.
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const headers = Object.fromEntries(
  vercel.headers[0]!.headers.map(({ key, value }) => [key, value]),
);

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi(), offlineApp()],
  // Small files stay real files, because the content policy blocks data addresses.
  build: { assetsInlineLimit: 0 },
  preview: { headers },
});
