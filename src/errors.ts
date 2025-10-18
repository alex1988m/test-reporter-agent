export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public context?: unknown,
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class FileProcessingError extends AppError {
  constructor(filePath: string, message: string) {
    super(
      `Error processing file ${filePath}: ${message}`,
      'FILE_PROCESSING_ERROR',
      { filePath },
    );
  }
}

export class EmbeddingGenerationError extends AppError {
  constructor(chunkText: string, message: string) {
    super(
      `Error generating embedding for chunk: ${chunkText}: ${message}`,
      'EMBEDDING_GENERATION_ERROR',
      { chunkText },
    );
  }
}

export class QueryProcessingError extends AppError {
  constructor(message: string, stage: string, context?: unknown) {
    super(
      `Query processing failed at ${stage}: ${message}`,
      'QUERY_PROCESSING_ERROR',
      context,
    );
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, operation: string, context?: unknown) {
    super(
      `Database operation '${operation}' failed: ${message}`,
      'DATABASE_ERROR',
      context,
    );
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string, context?: unknown) {
    super(`Configuration error: ${message}`, 'CONFIGURATION_ERROR', context);
  }
}

export class ModelError extends AppError {
  constructor(message: string, modelType: string, context?: unknown) {
    super(`${modelType} model error: ${message}`, 'MODEL_ERROR', context);
  }
}

export class OllamaServerError extends AppError {
  constructor(message: string, context?: unknown) {
    super(`Ollama server error: ${message}`, 'OLLAMA_SERVER_ERROR', context);
  }
}

export class ToolError extends AppError {
  constructor(message: string, toolName: string, context?: unknown) {
    super(`Tool '${toolName}' error: ${message}`, 'TOOL_ERROR', context);
  }
}

export class ClusterProcessingError extends AppError {
  constructor(
    public readonly clusterId: string,
    message: string,
    public readonly cause?: Error,
  ) {
    super(
      `Cluster ${clusterId} processing error: ${message}`,
      'CLUSTER_PROCESSING_ERROR',
      { cause },
    );
  }
}
