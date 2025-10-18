import { z } from 'zod';
import { ReportPortalDefectCategory } from '../query/types.js';
import { ModelType } from '../models/config.js';

/**
 * @file config.ts
 * @see docs/plans/8/phase_0_configuration.md
 */

const envSchema = z.object({
  DB_URI: z.string(),
  REPORTS_OUTPUT_DIR: z.string(),
  EMB_NUM: z.string().transform(Number),
  FOLDER: z.string(),
  RP_TOKEN: z.string(),
  RP_PROJECT: z.string(),
  RP_URL: z.string(),
  MODEL: z.enum(['MINILM', 'MINILML12']),
  ENRICHMENT_LINE_LIMIT: z.string().optional().default('500').transform(Number),
  CLUSTER_CONCURRENCY_LIMIT: z.string().optional().default('5').transform(Number),
  LAUNCH_CONCURRENCY_LIMIT: z.string().optional().default('5').transform(Number),
  LLM_PROVIDER: z.enum(['openai', 'ollama']).optional().default('openai'),
  OLLAMA_HOST: z.string().optional(),
  OLLAMA_MODEL: z.string().optional(),
  OPENAI_MODEL: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_API_URL: z.string().optional(),
  OPENAI_TEMPERATURE: z.string()
    .optional()
    .transform(v => (v ? parseFloat(v) : undefined)),
});

// Define the mapping from Report Portal issue type codes to DefectCategory
export const rpIssueTypeToDefectCategoryMap: Record<
  string,
  ReportPortalDefectCategory
> = {
  ab001: 'Automation Bug',
  pb001: 'Product Bug',
  si001: 'System Issue',
  ti001: 'To Investigate',
};

export interface RankingConfig {
  weights: {
    score: number;
    distance: number;
  };
  percentiles: number[];
  maxItems: number;
}

export interface DatabaseConfig {
  uri: string;
  poolSize?: number;
  retryAttempts?: number;
}

export interface RetryConfig {
  delays: number[];
  retryCounts: number;
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  successThreshold: number;
  timeout: number;
}

export interface AnalysisConfig {
  typeConfidenceThreshold: number;
  fixConfidenceThreshold: number;
  maxLLMInteractions: number;
  flakinessHistoryWindow: number;
  flakinessUnstablePercentageThreshold: number;
  defaultDefectCategory: string;
  retry?: RetryConfig;
  circuitBreaker?: CircuitBreakerConfig;
  /** Paths to check for enriching context by reading the full file content */
  contextEnrichmentPaths: string[];
  /** Maximum number of lines to read from enrichment files */
  enrichmentLineLimit: number;
  /** Maximum number of clusters that can be processed concurrently */
  clusterProcessingConcurrency: number;
  /** Maximum number of launches that can be processed concurrently */
  launchProcessingConcurrency: number;
}

export interface AppConfig {
  database: DatabaseConfig;
  ranking: RankingConfig;
  embedding: {
    numResults: number;
    modelName: ModelType;
  };
  reportPortal: {
    token: string;
    project: string;
    url: string;
    issueTypeMapping: Record<string, ReportPortalDefectCategory>;
  };
  analysis: AnalysisConfig;
  output: {
    clusterReportTemplatePath: string;
    launchReportTemplatePath: string;
    managerReportTemplatePath: string;
    reportsOutputDir: string;
    managerReportBaseFileName: string;
  };
  llm: {
    provider: string;
    openai?: {
      modelName: string;
      apiKey: string;
      baseURL?: string;
      temperature?: number;
    };
    ollama?: {
      modelName: string;
      host: string;
    };
  };
}

export class Config {
  private config: AppConfig;
  private env: z.infer<typeof envSchema>;

  constructor() {
    this.env = envSchema.parse(process.env);

    this.config = {
      database: {
        uri: this.env.DB_URI,
        poolSize: 5,
        retryAttempts: 3,
      },
      embedding: {
        numResults: this.env.EMB_NUM,
        modelName: this.env.MODEL,
      },
      ranking: {
        weights: { score: 0.7, distance: 0.3 },
        percentiles: [0.4, 0.3],
        maxItems: 3,
      },
      reportPortal: {
        token: this.env.RP_TOKEN,
        project: this.env.RP_PROJECT,
        url: this.env.RP_URL,
        issueTypeMapping: rpIssueTypeToDefectCategoryMap,
      },
      analysis: {
        typeConfidenceThreshold: 0.99,
        fixConfidenceThreshold: 0.99,
        maxLLMInteractions: 2,
        flakinessHistoryWindow: 10,
        flakinessUnstablePercentageThreshold: 30,
        defaultDefectCategory: 'To Investigate',
        contextEnrichmentPaths: ['/services/', '/api/steps/'],
        enrichmentLineLimit: this.env.ENRICHMENT_LINE_LIMIT,
        clusterProcessingConcurrency: this.env.CLUSTER_CONCURRENCY_LIMIT,
        launchProcessingConcurrency: this.env.LAUNCH_CONCURRENCY_LIMIT || 5,
      },
      output: {
        clusterReportTemplatePath: 'src/reporting/templates/cluster-report.hbs',
        launchReportTemplatePath: 'src/reporting/templates/launch-report.hbs',
        managerReportTemplatePath: 'src/reporting/templates/manager-report.hbs',
        reportsOutputDir: this.env.REPORTS_OUTPUT_DIR,
        managerReportBaseFileName: 'manager-report',
      },
      llm: {
        provider: this.env.LLM_PROVIDER,
        openai: this.env.LLM_PROVIDER === 'openai' ? {
          modelName: this.env.OPENAI_MODEL || '',
          apiKey: this.env.OPENAI_API_KEY || '',
          baseURL: this.env.OPENAI_API_URL,
          temperature: this.env.OPENAI_TEMPERATURE,
        } : undefined,
        ollama: this.env.LLM_PROVIDER === 'ollama' ? {
          modelName: this.env.OLLAMA_MODEL || '',
          host: this.env.OLLAMA_HOST || '',
        } : undefined,
      },
    };
  }

  get<T extends keyof AppConfig>(key: T): AppConfig[T] {
    return this.config[key];
  }

  getNodeEnv(): string {
    return process.env.NODE_ENV || 'development';
  }

  getLLMModelName(): string {
    const { provider, openai, ollama } = this.config.llm;
    return provider === 'openai' ? openai?.modelName || '' : ollama?.modelName || '';
  }

  getEmbeddingModelName(): ModelType {
    return this.config.embedding.modelName;
  }

  getFolderPath(): string {
    return this.env.FOLDER;
  }

  getDbUri(): string {
    return this.config.database.uri;
  }

  getLLMProvider(): string {
    return this.config.llm.provider;
  }

  getOpenAIApiKey(): string {
    return this.config.llm.openai?.apiKey || '';
  }

  getOpenAITemperature(): number | undefined {
    return this.config.llm.openai?.temperature;
  }

  getOpenAIApiURL(): string | undefined {
    return this.config.llm.openai?.baseURL;
  }

  getOllamaHost(): string {
    return this.config.llm.ollama?.host || '';
  }

  getOllamaModel(): string {
    return this.config.llm.ollama?.modelName || '';
  }

  getRpIssueTypeMapping(): Record<string, ReportPortalDefectCategory> {
    return this.config.reportPortal.issueTypeMapping;
  }

  getAll(): AppConfig {
    return this.config;
  }

  public getReportsOutputDir(): string {
    return this.config.output.reportsOutputDir;
  }

  public getLaunchProcessingConcurrency(): number {
    return this.config.analysis.launchProcessingConcurrency;
  }

  public getManagerReportBaseFileName(): string {
    return this.config.output.managerReportBaseFileName;
  }
}
