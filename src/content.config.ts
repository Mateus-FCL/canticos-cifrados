import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { canticoSchema } from './lib/cantico';
import { idDoArquivo } from './lib/hinarios';

// Um arquivo por hino: src/content/canticos/<hinario>/<número>.yaml (ex.: hc/001.yaml → id "hc-001").
const canticos = defineCollection({
  loader: glob({ pattern: '*/*.yaml', base: './src/content/canticos', generateId: ({ entry }) => idDoArquivo(entry) }),
  schema: canticoSchema,
});

export const collections = { canticos };
