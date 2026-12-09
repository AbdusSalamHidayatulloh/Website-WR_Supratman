import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const bilingual = z.object({ id: z.string(), en: z.string() });

const timeline = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/timeline' }),
  schema: z.object({
    year: z.number(),
    order: z.number(),
    title: bilingual,
    summary: bilingual,
    body: bilingual,
    images: z.array(z.object({
      file: z.string(),
      alt: bilingual,
      caption: bilingual,
      credit: z.string(),
      permission: z.string()
    })).default([]),
    sources: z.array(z.string()),
    verified: z.boolean()
  })
});

export const collections = { timeline };