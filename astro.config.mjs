import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://holf.services',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
  markdown: {
    syntaxHighlight: false
  },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "media-src 'self'",
        "manifest-src 'self'",
        "worker-src 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'"
      ],
      scriptDirective: {
        hashes: [
          // Theme boot script inlined by BaseLayout.astro (identical on every page).
          'sha256-GkkFASoOfuZiw2TNrdEbzMovrhk0TgxPzpxsoLCLNDE=',
          // Language-detection redirect inlined by src/pages/index.astro.
          'sha256-0KUdbY6guYrQKzBJ6UY2+J4TKaiL1Zc5j1ypbZBLLZs='
        ]
      }
    }
  },
  build: {
    inlineStylesheets: 'never'
  },
  vite: {
    build: {
      cssMinify: 'lightningcss'
    }
  }
});
