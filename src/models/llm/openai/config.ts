import { z } from 'zod';

export const openaiConfigSchema = z.object({
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_API_URL: z.string().url(),
  OPENAI_MODEL: z.string().min(1),
  LLM_PROVIDER: z.literal('openai'),
  OPENAI_TEMPERATURE: z.number().default(0.2),
});

export type OpenAIConfig = z.infer<typeof openaiConfigSchema>;
