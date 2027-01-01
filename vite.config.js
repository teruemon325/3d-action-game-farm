import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // サブディレクトリに置いても動くように相対パスで出力
  build: { chunkSizeWarningLimit: 800 }, // three.js 本体のぶん
});
