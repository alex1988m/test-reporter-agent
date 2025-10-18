import { Constructor } from '../types/global.js';

interface RegistrationOptions {
  singleton?: boolean;
}

export class Container {
  private static instance: Container;
  private readonly instances = new Map<symbol, unknown>();
  private readonly factories = new Map<
    symbol,
    { factory: (container: Container) => unknown; singleton: boolean }
  >();

  private constructor() {}

  static getInstance(): Container {
    if (!Container.instance) {
      Container.instance = new Container();
    }
    return Container.instance;
  }

  register<T>(
    token: symbol,
    factory: (container: Container) => T,
    options: RegistrationOptions = {},
  ): void {
    this.factories.set(token, {
      factory,
      singleton: options.singleton || false,
    });
  }

  registerSingleton<T>(token: symbol, Class: Constructor<T>): void {
    this.register(
      token,
      container => {
        if (!this.instances.has(token)) {
          this.instances.set(token, new Class());
        }
        return this.instances.get(token) as T;
      },
      { singleton: true },
    );
  }

  resolve<T>(token: symbol): T {
    const registration = this.factories.get(token);
    if (!registration) {
      throw new Error(`No factory registered for token: ${token.toString()}`);
    }

    const { factory, singleton } = registration;

    if (singleton && this.instances.has(token)) {
      return this.instances.get(token) as T;
    }

    const instance = factory(this) as T;

    if (singleton) {
      this.instances.set(token, instance);
    }

    return instance;
  }
}

export const TOKENS = {
  AppLogger: Symbol('AppLogger'),
  LaunchReportWriter: Symbol('LaunchReportWriter'),
  EmbeddingModel: Symbol('EmbeddingModel'),
  Database: Symbol('Database'),
  Config: Symbol('Config'),
  FileSystem: Symbol('FileSystem'),
  LaunchProcessor: Symbol('LaunchProcessor'),
  ReportPortalClient: Symbol('ReportPortalClient'),
  ReportService: Symbol('ReportService'),
  RankingStrategy: Symbol('RankingStrategy'),
  QueryNormalizer: Symbol('QueryNormalizer'),
  Reranker: Symbol('Reranker'),
  LLMClient: Symbol('LLMClient'),
  FileProcessor: Symbol('FileProcessor'),
  App: Symbol('App'),
  ChatModel: Symbol('ChatModel'),
  // Templates
  SummaryPrompt: Symbol('SummaryPrompt'),
  ManagerSummaryPrompt: Symbol('ManagerSummaryPrompt'),
  FixSuggestionAgentPrompt: Symbol('FixSuggestionAgentPrompt'),
  DetermineDefectTypePrompt: Symbol('DetermineDefectTypePrompt'),
  // Post-processing stages
  LaunchSummaryGenerator: Symbol('LaunchSummaryGenerator'),
  // Multi-launch functionality
  MultiLaunchProcessor: Symbol('MultiLaunchProcessor'),
  MultiLaunchSummaryGenerator: Symbol('MultiLaunchSummaryGenerator'),
  ManagerReportWriter: Symbol('ManagerReportWriter'),

  // Query processing components
  ClusterProcessor: Symbol('ClusterProcessor'),
  // Tools
  ReadClassTool: Symbol('ReadClassTool'),
  ReadMethodTool: Symbol('ReadMethodTool'),
  ReadFunctionTool: Symbol('ReadFunctionTool'),
  ReadFileTool: Symbol('ReadFileTool'),
  // AST Services
  AstParser: Symbol('AstParser'),
  ImportFilter: Symbol('ImportFilter'),
  // Agent Nodes
  TestContextExtractor: Symbol('TestContextExtractor'),
  GetRpDataNode: Symbol('GetRpDataNode'),
  GetInitialContextNode: Symbol('GetInitialContextNode'),
  ErrorHandlerNode: Symbol('ErrorHandlerNode'),
  ErrorTypeKnownNode: Symbol('ErrorTypeKnownNode'),
  AssessFlakinessNode: Symbol('AssessFlakinessNode'),
  AnalyzeErrorAndSuggestFixNode: Symbol('AnalyzeErrorAndSuggestFixNode'),
  DetermineDefectTypeNode: Symbol('DetermineDefectTypeNode'),
  RetryCheckDefectTypeNode: Symbol('RetryCheckDefectTypeNode'),
  ToolCallCheckDefectTypeNode: Symbol('ToolCallCheckDefectTypeNode'),
  TypeConfidenceCheckNode: Symbol('TypeConfidenceCheckNode'),
  GetAdditionalContextToolsNode: Symbol('GetAdditionalContextToolsNode'),
  FixConfidenceCheckNode: Symbol('FixConfidenceCheckNode'),
  RetryCheckFixSuggestionNode: Symbol('RetryCheckFixSuggestionNode'),
  ToolCallCheckFixSuggestionNode: Symbol('ToolCallCheckFixSuggestionNode'),
  AnalysisAgent: Symbol('AnalysisAgent'),
  CreateFinalReportNode: Symbol('CreateFinalReportNode'),
  LangChainAgent: Symbol('LangChainAgent'),
  AgentNodeMap: Symbol('AgentNodeMap'),
} as const;
