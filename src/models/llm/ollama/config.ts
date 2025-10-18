import { z } from 'zod';

export const ollamaConfigSchema = z.object({
  OLLAMA_HOST: z.string().url(),
  OLLAMA_MODEL: z.string().min(1),
  LLM_PROVIDER: z.literal('ollama'),
});

export type OllamaConfig = z.infer<typeof ollamaConfigSchema>;
