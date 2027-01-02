import { defineConfig } from 'vite';
import { version } from './package.json' with { type: 'json' };

export default defineConfig({
  base: './', // サブディレクトリに置いても動くように相対パスで出力
  define: { __APP_VERSION__: JSON.stringify(version) }, // ゲームに出すバージョン。package.json で管理する
  build: { chunkSizeWarningLimit: 800 }, // three.js 本体のぶん
});
