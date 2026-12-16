import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import remarkGfm from 'remark-gfm';
import { unified } from '@astrojs/markdown-remark';

export default defineConfig({
  site: 'https://jjhang42.github.io',
  base: '/decision-language-model',
  output: 'static',
  integrations: [mdx()],
  markdown: { processor: unified({ remarkPlugins: [[remarkGfm, { singleTilde: false }]] }) },
  vite: { build: { chunkSizeWarningLimit: 500 } },
});
