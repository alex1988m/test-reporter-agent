export type ModelType = 'MINILML12' | 'MINILM' | 'RERANKER';

type Quantization =
  | 'auto'
  | 'fp32'
  | 'fp16'
  | 'q8'
  | 'int8'
  | 'uint8'
  | 'q4'
  | 'bnb4'
  | 'q4f16';

export interface ModelConfig {
  name: string;
  maxTokens: number;
  dimension: number;
  quantization?: Quantization;
}

export const MODELS = {
  MINILML12: {
    name: 'sentence-transformers/all-MiniLM-L12-v2',
    maxTokens: 512,
    dimension: 384,
  },
  MINILM: {
    name: 'Xenova/all-MiniLM-L6-v2',
    maxTokens: 512,
    dimension: 384,
  },
  RERANKER: {
    name: 'Xenova/ms-marco-MiniLM-L-6-v2',
    maxTokens: 512,
    dimension: 384,
    quantization: 'fp16',
  },
} satisfies Record<ModelType, ModelConfig>;
