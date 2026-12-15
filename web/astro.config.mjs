import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import remarkGfm from 'remark-gfm';
import { unified } from '@astrojs/markdown-remark';

export default defineConfig({
  site: 'https://jjhang42.github.io',
  base: '/decision-language-model',
  output: 'static',
  integrations: [react(), mdx()],
  markdown: { processor: unified({ remarkPlugins: [[remarkGfm, { singleTilde: false }]] }) },
  vite: { build: { chunkSizeWarningLimit: 500 } },
});
