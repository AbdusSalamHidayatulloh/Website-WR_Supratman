import { defineConfig } from 'astro/config';

export default defineConfig({
  i18n: {
    defaultLocale: 'id',
    locales: ['id', 'en'],
    routing: { prefixDefaultLocale: true }
  }
});