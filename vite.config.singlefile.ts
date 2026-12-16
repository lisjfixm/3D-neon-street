import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

// Standalone single-file build. This config is intentionally NOT used by the
// regular `vite build` (which keeps chunk splitting for the deployed Pages).
// It merges every dynamic world chunk + three-core/addons + react vendor +
// GTAOPass into one JS bundle, inlines the single CSS, converts the favicon to
// a data URI, and leaves the Google Fonts <link> as a live external link.

const root = __dirname;
const outDir = path.resolve(root, 'dist-single');

function isLocalAsset(url: string): boolean {
  return (
    !/^(https?:)?\/\//.test(url) &&
    !url.startsWith('data:') &&
    !url.startsWith('#') &&
    !url.startsWith('mailto:')
  );
}

function inlineSingleFile(): Plugin {
  return {
    name: 'inline-single-file',
    apply: 'build',
    closeBundle(): void {
      const htmlPath = path.join(outDir, 'index.html');
      // Parse the small original HTML once; collect exact local asset tags
      // before any inlining so regexes never scan the giant inserted bundle.
      const original = fs.readFileSync(htmlPath, 'utf8');
      let html = original;

      // 1. Favicon SVG -> base64 data URI.
      const faviconPath = path.join(root, 'public', 'favicon.svg');
      if (fs.existsSync(faviconPath)) {
        const dataUri =
          'data:image/svg+xml;base64,' +
          fs.readFileSync(faviconPath).toString('base64');
        html = html.replace(
          /<link\b[^>]*rel="icon"[^>]*>/,
          `<link rel="icon" type="image/svg+xml" href="${dataUri}" />`,
        );
      }

      // 2. Inline local <script src> modules.
      const scriptTags = [
        ...original.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g),
      ];
      for (const match of scriptTags) {
        const [tag, src] = match;
        if (!isLocalAsset(src)) continue;
        const file = path.join(
          outDir,
          decodeURIComponent(src.replace(/^\.?\//, '')),
        );
        const code = fs
          .readFileSync(file, 'utf8')
          // Escape the closing tag so the inline <script> is not closed early.
          .replace(/<\/script>/g, '<\\/script>');
        // Function replacement: the returned string is inserted verbatim, so
        // any `$1`/`$2`/`$&` sequences inside the bundle are not mangled by
        // replace's capture-group substitution.
        html = html.replace(tag, () => `<script type="module">${code}</script>`);
      }

      // 3. Inline local <link rel="stylesheet"> (Google Fonts stylesheet kept).
      const cssTags = [
        ...original.matchAll(
          /<link\b[^>]*rel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*\/?>/g,
        ),
      ];
      for (const match of cssTags) {
        const [tag, href] = match;
        if (!isLocalAsset(href)) continue;
        const file = path.join(
          outDir,
          decodeURIComponent(href.replace(/^\.?\//, '')),
        );
        const css = fs
          .readFileSync(file, 'utf8')
          .replace(/<\/style>/g, '<\\/style>');
        // Function replacement to keep `$` sequences inside the CSS verbatim.
        html = html.replace(tag, () => `<style>${css}</style>`);
      }

      // 4. Drop any local modulepreload links (no split chunks left to preload).
      html = html.replace(/<link\b[^>]*rel="modulepreload"[^>]*\/?>/g, '');

      fs.writeFileSync(htmlPath, html, 'utf8');

      // Local assets are fully inlined; remove the emitted assets directory and
      // the copied public favicon root copy.
      const assetsDir = path.join(outDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        fs.rmSync(assetsDir, {recursive: true, force: true});
      }
      const faviconCopy = path.join(outDir, 'favicon.svg');
      if (fs.existsSync(faviconCopy)) {
        fs.rmSync(faviconCopy, {force: true});
      }
    },
  };
}

export default defineConfig(() => ({
  base: './',
  plugins: [react(), tailwindcss(), inlineSingleFile()],
  resolve: {
    alias: {
      '@': path.resolve(root, '.'),
    },
  },
  build: {
    outDir: 'dist-single',
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      output: {
        // Merge all dynamic imports into the single entry bundle (no split chunks).
        inlineDynamicImports: true,
        manualChunks: undefined,
        entryFileNames: 'assets/entry.js',
        assetFileNames: 'assets/[name][ext]',
      },
    },
  },
}));
