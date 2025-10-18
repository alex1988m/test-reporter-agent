import dotenv from 'dotenv';
dotenv.config();
import { CompiledStateGraph } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import fs from 'fs/promises';
import { Container, TOKENS } from './container.js';
import { Logger, AppLogger } from '../logger.js';
import { CreateFinalReportNode } from '../query/agent/nodes/create-final-report-node.js';
import { ReportService } from '../reporting/report.service.js';
import { App } from '../app.js';
import { AppConfig, Config } from '../config/config.js';
import { DBClient } from '../db/client.js';
import { AgentNodeImplementations } from '../query/agent/graph/node-registrar.js';
import { IWriter } from '../common/interfaces.js';
import { IMultiLaunchSummaryGenerator, LaunchReportInput, ManagerReportInput } from '../query/types.js';

import { EmbeddingDatabase, IEmbeddingDatabase } from '../db/db.js';
import { EmbeddingModelFactory } from '../models/embedding/factory.js';
import { FileSystem } from '../processors/fs.js';
import { LaunchProcessor } from '../query/launch-processor.js';
import {
  HybridRankingStrategy,
  RankingStrategy,
} from '../query/ranking/ranking-strategy.js';
import { ReportPortalClient } from '../rp/client.js';
import { LlmClientFactory } from '../models/llm/factory.js';
import { EmbeddingModel } from '../models/embedding/base-model.js';
import { FileProcessor } from '../processors/file-processor.js';
import { MODELS } from '../models/config.js';
import { Reranker } from '../models/reranker/reranker.js';
import { ClusterProcessor } from '../query/cluster-processor.js';
import { LaunchReportWriter } from '../query/launch-report-writer.js';
import { AstParser } from '../ast/parser.js';
import { ImportFilter } from '../ast/import-filter.js';
import { SummaryExpertPrompt } from '../query/prompts/summary-expert-prompt.js';
import { FixSuggestionAgentPrompt } from '../query/prompts/fix-suggestion-agent-prompt.js';
import { DetermineDefectTypePrompt } from '../query/prompts/determine-defect-type-prompt.js';
import { LaunchSummaryGenerator } from '../query/launch-summary-generator.js';
import { ILlmClient } from '../models/llm/types.js';
import {
  ReadClassTool,
  ReadFileTool,
  ReadFunctionTool,
  ReadMethodTool,
} from '../query/agent/tools/langchain-tools.js';
import { AnalysisAgent } from '../query/agent/langchain-agent.js';
import { GetRpDataNode } from '../query/agent/nodes/get-rp-data-node.js';
import { AgentState, INode } from '../query/types.js';

import { GetInitialContextNode } from '../query/agent/nodes/get-initial-context-node.js';
import { ErrorHandlerNode } from '../query/agent/nodes/error-handler-node.js';
import { TestContextExtractor } from '../processors/extractors/test-context-extractor.js';
import { AssessFlakinessNode } from '../query/agent/nodes/assess-flakiness-node.js';
import { AnalyzeErrorAndSuggestFixNode } from '../query/agent/nodes/analyze-error-and-suggest-fix-node.js';
import { ErrorTypeKnownNode } from '../query/agent/nodes/error-type-known-node.js';
import { DetermineDefectTypeNode } from '../query/agent/nodes/determine-defect-type-node.js';

import { RetryCheckDefectTypeNode } from '../query/agent/nodes/retry-check-defect-type-node.js';
import { ToolCallCheckDefectTypeNode } from '../query/agent/nodes/tool-call-check-defect-type-node.js';
import { GetAdditionalContextToolsNode } from '../query/agent/nodes/get-additional-context-tools-node.js';
import { FixConfidenceCheckNode } from '../query/agent/nodes/fix-confidence-check-node.js';
import { RetryCheckFixSuggestionNode } from '../query/agent/nodes/retry-check-fix-suggestion-node.js';
import { ToolCallCheckFixSuggestionNode } from '../query/agent/nodes/tool-call-check-fix-suggestion-node.js';
import { TypeConfidenceCheckNode } from '../query/agent/nodes/type-confidence-check-node.js';
import { ManagerReportWriter } from '../query/manager-report-writer.js';
import { MultiLaunchProcessor } from '../query/multi-launch-processor.js';
import { MultiLaunchSummaryGenerator } from '../query/multi-launch-summary-generator.js';
import { ManagerSummaryPrompt } from '../query/prompts/manager-summary-prompt.js';

// Initialize core dependencies
const container = Container.getInstance();

// Create and register core dependencies first
const loggerInstance = new Logger().getLogger();
container.register(TOKENS.AppLogger, () => loggerInstance, { singleton: true });
container.registerSingleton(TOKENS.Config, Config);

await Reranker.init(MODELS.RERANKER, loggerInstance);
await EmbeddingModelFactory.init(
  loggerInstance,
  container.resolve<Config>(TOKENS.Config),
);
await LlmClientFactory.init(loggerInstance, container.resolve<Config>(TOKENS.Config));

// Register remaining class singletons
container.register(
  TOKENS.FileSystem,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    return new FileSystem(logger);
  },
  { singleton: true },
);
container.registerSingleton(TOKENS.SummaryPrompt, SummaryExpertPrompt);

// Register DetermineDefectTypePrompt with Config injection
container.register(
  TOKENS.DetermineDefectTypePrompt,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new DetermineDefectTypePrompt(config);
  },
  { singleton: true },
);
container.register(
  TOKENS.TestContextExtractor,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    return new TestContextExtractor(
      logger,
      container.resolve<Config>(TOKENS.Config),
    );
  },
  { singleton: true },
);
container.register(
  TOKENS.FixSuggestionAgentPrompt,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new FixSuggestionAgentPrompt(config);
  },
  { singleton: true },
);

container.register(TOKENS.LLMClient, () => LlmClientFactory.getInstance(), {
  singleton: true,
});

// Register ChatOpenAI as singleton
container.register(
  TOKENS.ChatModel,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new ChatOpenAI({
      openAIApiKey: config.getOpenAIApiKey(),
      modelName: config.getLLMModelName(),
      temperature: config.getOpenAITemperature() ?? 0.2,
      configuration: config.getOpenAIApiURL() ? { baseURL: config.getOpenAIApiURL() } : undefined,
    });
  },
  { singleton: true },
);

container.register(
  TOKENS.RankingStrategy,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new HybridRankingStrategy(config);
  },
  { singleton: true },
);

// Register singleton factories for core services
container.register(
  TOKENS.EmbeddingModel,
  () => {
    return EmbeddingModelFactory.getInstance().model;
  },
  { singleton: true },
);

container.register(
  TOKENS.Reranker,
  () => {
    return EmbeddingModelFactory.getInstance().reranker;
  },
  { singleton: true },
);

container.register(
  TOKENS.Database,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const dbClient = new DBClient(logger);
    const model = container.resolve<EmbeddingModel>(TOKENS.EmbeddingModel);
    const dimension = model.getDimension();
    return new EmbeddingDatabase(
      dbClient,
      dimension,
      logger,
      container.resolve<Config>(TOKENS.Config),
    );
  },
  { singleton: true },
);

// Register AST services
container.register(
  TOKENS.AstParser,
  () => {
    return (source: string, sourceFile: string) =>
      new AstParser(source, sourceFile);
  },
  { singleton: true },
);

container.register(
  TOKENS.ImportFilter,
  () => {
    return (source: string, sourceFile: string) =>
      new ImportFilter(source, sourceFile);
  },
  { singleton: true },
);

container.register(
  TOKENS.ManagerSummaryPrompt,
  () => new ManagerSummaryPrompt(),
  { singleton: true },
);

container.register(
  TOKENS.MultiLaunchSummaryGenerator,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const llmClient = container.resolve<ILlmClient>(TOKENS.LLMClient);
    const config = container.resolve<Config>(TOKENS.Config);
    const promptGenerator = container.resolve<ManagerSummaryPrompt>(TOKENS.ManagerSummaryPrompt);
    return new MultiLaunchSummaryGenerator(logger, llmClient, config, promptGenerator);
  },
  { singleton: true },
);

container.register(
  TOKENS.ManagerReportWriter,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const reportService = container.resolve<ReportService>(TOKENS.ReportService);
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    return new ManagerReportWriter(config, logger, reportService, fs);
  },
  { singleton: true },
);

container.register(
  TOKENS.MultiLaunchProcessor,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const launchProcessor = container.resolve<LaunchProcessor>(TOKENS.LaunchProcessor);
    const summaryGenerator = container.resolve<IMultiLaunchSummaryGenerator>(
      TOKENS.MultiLaunchSummaryGenerator,
    );
    const reportWriter = container.resolve<IWriter<ManagerReportInput>>(
      TOKENS.ManagerReportWriter,
    );
    return new MultiLaunchProcessor(config, logger, launchProcessor, summaryGenerator, reportWriter);
  },
  { singleton: true },
);

// Register tools with dependencies
container.register(
  TOKENS.ReadClassTool,
  container => {
    const db = container.resolve<IEmbeddingDatabase>(TOKENS.Database);
    const model = container.resolve<EmbeddingModel>(TOKENS.EmbeddingModel);
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    return new ReadClassTool(db, model, fs);
  },
  { singleton: true },
);

container.register(
  TOKENS.ReadMethodTool,
  container => {
    const db = container.resolve<IEmbeddingDatabase>(TOKENS.Database);
    const model = container.resolve<EmbeddingModel>(TOKENS.EmbeddingModel);
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    return new ReadMethodTool(db, model, fs);
  },
  { singleton: true },
);

container.register(
  TOKENS.ReadFunctionTool,
  container => {
    const db = container.resolve<IEmbeddingDatabase>(TOKENS.Database);
    const model = container.resolve<EmbeddingModel>(TOKENS.EmbeddingModel);
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    return new ReadFunctionTool(db, model, fs);
  },
  { singleton: true },
);

container.register(
  TOKENS.ReadFileTool,
  container => {
    const db = container.resolve<IEmbeddingDatabase>(TOKENS.Database);
    const model = container.resolve<EmbeddingModel>(TOKENS.EmbeddingModel);
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    const config = container.resolve<Config>(TOKENS.Config);
    return new ReadFileTool(db, model, fs, config);
  },
  { singleton: true },
);

container.register(
  TOKENS.LaunchSummaryGenerator,
  container => {
    const llmClient = container.resolve<ILlmClient>(TOKENS.LLMClient);
    const summaryPrompt = container.resolve<SummaryExpertPrompt>(
      TOKENS.SummaryPrompt,
    );
    const rpClient = container.resolve<ReportPortalClient>(
      TOKENS.ReportPortalClient,
    );
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    return new LaunchSummaryGenerator(
      llmClient,
      summaryPrompt,
      rpClient,
      logger,
    );
  },
  { singleton: true },
);

container.register(
  TOKENS.ClusterProcessor,
  container => {
    const agentGraph = container.resolve<
      CompiledStateGraph<AgentState, Partial<AgentState>, string>
    >(TOKENS.LangChainAgent);
    return new ClusterProcessor(agentGraph);
  },
  { singleton: true },
);

// --- New Agent Node Registrations (Non-Singleton) ---

container.register(
  TOKENS.GetRpDataNode,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const rpClient = container.resolve<ReportPortalClient>(
      TOKENS.ReportPortalClient,
    );
    const config = container.resolve<Config>(TOKENS.Config);
    return new GetRpDataNode(logger, rpClient, config);
  },
  { singleton: false },
);

container.register(
  TOKENS.GetInitialContextNode,
  container => {
    const embeddingModel = container.resolve<EmbeddingModel>(
      TOKENS.EmbeddingModel,
    );
    const db = container.resolve<IEmbeddingDatabase>(TOKENS.Database);
    const config = container.resolve<Config>(TOKENS.Config);
    const reranker = container.resolve<Reranker>(TOKENS.Reranker);
    const rankingStrategy = container.resolve<RankingStrategy>(
      TOKENS.RankingStrategy,
    );
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const testContextExtractor = container.resolve<TestContextExtractor>(
      TOKENS.TestContextExtractor,
    );
    return new GetInitialContextNode(
      embeddingModel,
      db,
      config,
      reranker,
      rankingStrategy,
      fs,
      testContextExtractor,
      logger,
    );
  },
  { singleton: false },
);

container.register(
  TOKENS.ErrorTypeKnownNode,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new ErrorTypeKnownNode(config);
  },
  { singleton: false },
);

container.register(
  TOKENS.ErrorHandlerNode,
  container =>
    new ErrorHandlerNode(container.resolve<AppLogger>(TOKENS.AppLogger)),
  {
    singleton: false,
  },
);

container.register(
  TOKENS.AssessFlakinessNode,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const config = container.resolve<Config>(TOKENS.Config);
    const rpClient = container.resolve<ReportPortalClient>(
      TOKENS.ReportPortalClient,
    );
    return new AssessFlakinessNode(logger, config, rpClient);
  },
  { singleton: false },
);

container.register(
  TOKENS.AnalyzeErrorAndSuggestFixNode,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const chatModel = container.resolve<ChatOpenAI>(TOKENS.ChatModel);
    const promptTemplate = container.resolve<FixSuggestionAgentPrompt>(
      TOKENS.FixSuggestionAgentPrompt,
    );
    return new AnalyzeErrorAndSuggestFixNode(logger, chatModel, promptTemplate);
  },
  { singleton: false },
);

// Add new node registrations
container.register(
  TOKENS.DetermineDefectTypeNode,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const chatModel = container.resolve<ChatOpenAI>(TOKENS.ChatModel);
    const prompt = container.resolve<DetermineDefectTypePrompt>(
      TOKENS.DetermineDefectTypePrompt,
    );
    return new DetermineDefectTypeNode(logger, chatModel, prompt);
  },
  { singleton: false },
);

// Register new retry and tool call nodes
container.register(
  TOKENS.RetryCheckDefectTypeNode,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new RetryCheckDefectTypeNode(config);
  },
  { singleton: false },
);

// Register AgentNodeMap provider
container.register(
  TOKENS.AgentNodeMap,
  (container: Container) => ({
    getRpDataNode: container.resolve(TOKENS.GetRpDataNode),
    getInitialContextNode: container.resolve(TOKENS.GetInitialContextNode),
    errorTypeKnownNode: container.resolve(TOKENS.ErrorTypeKnownNode),
    assessFlakinessNode: container.resolve(TOKENS.AssessFlakinessNode),
    determineDefectTypeNode: container.resolve(TOKENS.DetermineDefectTypeNode),
    retryCheckDefectTypeNode: container.resolve(
      TOKENS.RetryCheckDefectTypeNode,
    ),
    toolCallCheckDefectTypeNode: container.resolve(
      TOKENS.ToolCallCheckDefectTypeNode,
    ),
    getAdditionalContextToolsNode: container.resolve(
      TOKENS.GetAdditionalContextToolsNode,
    ),
    analyzeErrorAndSuggestFixNode: container.resolve(
      TOKENS.AnalyzeErrorAndSuggestFixNode,
    ),
    errorHandlerNode: container.resolve(TOKENS.ErrorHandlerNode),
    fixConfidenceCheckNode: container.resolve(TOKENS.FixConfidenceCheckNode),
    retryCheckFixSuggestionNode: container.resolve(
      TOKENS.RetryCheckFixSuggestionNode,
    ),
    toolCallCheckFixSuggestionNode: container.resolve(
      TOKENS.ToolCallCheckFixSuggestionNode,
    ),
    createFinalReportNode: container.resolve(TOKENS.CreateFinalReportNode),
    typeConfidenceCheckNode: container.resolve(TOKENS.TypeConfidenceCheckNode),
  }),
  { singleton: true },
);

container.register(
  TOKENS.ToolCallCheckDefectTypeNode,
  () => new ToolCallCheckDefectTypeNode(),
  { singleton: false },
);

container.register(
  TOKENS.TypeConfidenceCheckNode,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new TypeConfidenceCheckNode(config);
  },
  { singleton: false },
);
container.register(
  TOKENS.GetAdditionalContextToolsNode,
  container => {
    return new GetAdditionalContextToolsNode(
      container.resolve<ReadClassTool>(TOKENS.ReadClassTool),
      container.resolve<ReadMethodTool>(TOKENS.ReadMethodTool),
      container.resolve<ReadFunctionTool>(TOKENS.ReadFunctionTool),
      container.resolve<ReadFileTool>(TOKENS.ReadFileTool),
      container.resolve<AppLogger>(TOKENS.AppLogger),
    );
  },
  { singleton: false },
);

// Register fix suggestion conditional nodes
container.register(
  TOKENS.FixConfidenceCheckNode,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    return new FixConfidenceCheckNode(config);
  },
  { singleton: false },
);

container.register(
  TOKENS.RetryCheckFixSuggestionNode,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    return new RetryCheckFixSuggestionNode(config, logger);
  },
  { singleton: false },
);

container.register(
  TOKENS.ToolCallCheckFixSuggestionNode,
  () => new ToolCallCheckFixSuggestionNode(),
  { singleton: false },
);
container.register(
  TOKENS.ReportService,
  container => {
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    const config = container.resolve<Config>(TOKENS.Config);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    return new ReportService(fs, config, logger);
  },
  { singleton: false },
);



container.register(
  TOKENS.CreateFinalReportNode,
  container => {
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const reportService = container.resolve<ReportService>(TOKENS.ReportService);
    return new CreateFinalReportNode(fs, logger, reportService);
  },
  { singleton: false },
);

container.register(
  TOKENS.AnalysisAgent,
  container =>
    new AnalysisAgent(
      container.resolve<Config>(TOKENS.Config),
      container.resolve<AgentNodeImplementations>(TOKENS.AgentNodeMap),
      container.resolve<AppLogger>(TOKENS.AppLogger),
    ),
  { singleton: false },
);

container.register(
  TOKENS.LangChainAgent,
  container => {
    const agentBuilder = container.resolve<AnalysisAgent>(TOKENS.AnalysisAgent);
    return agentBuilder.getGraph();
  },
  { singleton: false },
);

// Register singleton factory for pipeline

container.register(
  TOKENS.FileProcessor,
  container => {
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);
    const db = container.resolve<EmbeddingDatabase>(TOKENS.Database);
    const model = container.resolve<EmbeddingModel>(TOKENS.EmbeddingModel);
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const config = container.resolve<Config>(TOKENS.Config);
    return new FileProcessor(logger, fs, db, model, config);
  },
  { singleton: true },
);

container.register(
  TOKENS.ReportPortalClient,
  container => {
    const config = container.resolve<Config>(TOKENS.Config);
    const { token, project, url } = config.get('reportPortal');
    return new ReportPortalClient({
      token,
      projectName: project,
      baseURL: url,
    });
  },
  { singleton: true },
);

container.register(
  TOKENS.LaunchReportWriter,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const config = container.resolve<Config>(TOKENS.Config);
    const reportService = container.resolve<ReportService>(TOKENS.ReportService);
    const fs = container.resolve<FileSystem>(TOKENS.FileSystem);

    return new LaunchReportWriter(
      logger,
      config,
      reportService,
      fs
    );
  },
  { singleton: true }
);

container.register(
  TOKENS.LaunchProcessor,
  container => {
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    const rpClient = container.resolve<ReportPortalClient>(TOKENS.ReportPortalClient);
    const clusterProcessor = container.resolve<ClusterProcessor>(TOKENS.ClusterProcessor);
    const launchSummaryGenerator = container.resolve<LaunchSummaryGenerator>(TOKENS.LaunchSummaryGenerator);
    const launchReportWriter = container.resolve<IWriter<LaunchReportInput>>(TOKENS.LaunchReportWriter);
    const config = container.resolve<Config>(TOKENS.Config);

    return new LaunchProcessor(
      logger,
      rpClient,
      clusterProcessor,
      launchSummaryGenerator,
      launchReportWriter,
      config
    );
  },
  { singleton: true }
);

container.register(
  TOKENS.App,
  container => {
    return new App(
      container.resolve<AppLogger>(TOKENS.AppLogger),
      container.resolve<IEmbeddingDatabase>(TOKENS.Database),
      container.resolve<FileProcessor>(TOKENS.FileProcessor),
      container.resolve<LaunchProcessor>(TOKENS.LaunchProcessor),
      container.resolve<MultiLaunchProcessor>(TOKENS.MultiLaunchProcessor),
      container.resolve<ILlmClient>(TOKENS.LLMClient),
      container.resolve<Config>(TOKENS.Config),
    );
  },
  { singleton: true },
);

export { container };
