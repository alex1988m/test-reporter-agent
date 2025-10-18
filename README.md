# Repository Query Service

A service for embedding, storing, and querying repository content with semantic search capabilities.

## Architecture

### Core Components

- **Dependency Injection Container**: Centralized dependency management using Symbol-based token registry
  - Factory pattern for flexible instance creation
  - Singleton lifecycle management
  - Interface-driven dependency resolution
- **Query Processing Pipeline**: Modular query processing with distinct stages
  - Pre-processing: Query normalization and context extraction
  - Processing: Embedding generation and semantic analysis
  - Post-processing: Clustering and summary generation
- **Configuration Management**: Type-safe configuration with Zod validation
  - Runtime configuration structure
  - Environment variable transformations
  - Strongly typed config access
  - Error analysis configuration with confidence thresholds and limits
- **Error Handling System**: Structured error hierarchy
  - Context preservation through AppError base class
  - Error code system for categorization
  - Recovery strategies per error type

### Pipeline Stages

1. **Normalization**: Query text preprocessing and standardization
2. **Context Extraction**: Service and test context analysis
3. **Embedding Generation**: Semantic vector creation
4. **Reranking**: Semantic similarity scoring with hybrid weights
5. **Analysis**: Cluster-based error pattern detection
6. **Summary**: Launch summary and recommendation generation

### Key Features

- Type-safe codebase with TypeScript
- Modular architecture with SOLID principles
- Error handling with context preservation
- Configuration validation with Zod
- Dependency injection with token registry
- LLM integration for analysis
- Cluster-based error detection

## Project Structure

```
src/
├── config/           # Configuration management
├── db/              # Database operations and table definitions
├── di/              # Dependency injection with token registry
├── errors/          # Error handling and hierarchy
├── models/          # Core domain models
│   ├── embedding/   # Embedding model implementations
│   ├── llm/        # Language model integrations
│   │   ├── ollama/ # Ollama server integration
│   │   └── openai/ # OpenAI client implementation
│   ├── reranker/   # Reranking logic
│   └── tokenizer/  # Text tokenization utilities
├── processors/      # Content processors
│   ├── collectors/ # Data collection implementations
│   └── extractors/ # Context extraction logic
├── query/          # Query processing
│   ├── pipeline/   # Pipeline stage implementations
│   │   └── stages/ # Individual processing stages
│   ├── prompts/    # LLM prompt templates
│   └── ranking/    # Ranking strategies
├── rp/             # Report Portal integration
└── types/          # Type definitions and declarations
```

## Code Quality

- Cyclomatic Complexity: ≤6
- Cognitive Complexity: ≤6
- Error Recovery: Structured error handling

## Setup

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/test-reporter-agent.git
   cd test-reporter-agent
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` with your values. See [Environment Variables](#environment-variables) section below.

4. **Run the service:**
   ```bash
   npm run test
   ```

### Development

- **Type checking:** `npx tsc --noEmit`
- **Format code:** `npm run prettier`
- **Build & run:** `npm run test`

## Environment Variables

Configure these in your `.env` file (see `.env.example` for template):

```env
# Database Configuration
DB_URI=data/lancedb              # LanceDB database path
EMB_NUM=10                       # Number of embeddings

# Report Portal Configuration
RP_TOKEN=your_token_here         # Report Portal API token
RP_URL=https://your-rp-url/api/v1
RP_PROJECT=your_project

# LLM Configuration
LLM_PROVIDER=openai              # 'openai' or 'ollama'
OPENAI_API_KEY=your_key_here
OPENAI_API_URL=https://openrouter.ai/api/v1
OPENAI_MODEL=google/gemini-2.5-flash-preview-05-20
```

**⚠️ Security:** Never commit `.env` file. Use `.env.example` for documentation.

## Usage

```typescript
// Initialize with dependency injection
const app = container.resolve<App>(TOKENS.App);

// Process repository files before using
await app.processFiles(process.env.FOLDER!);

// Process launch errors
const launchId = '15235'; // Skyline project
await app.processLaunch(launchId);
```

## Architecture Improvements

1. **Dependency Management**

   - Symbol-based token registry
   - Factory pattern implementation
   - Singleton lifecycle control
   - Interface-driven design

2. **Query Processing**

   - Multi-stage pipeline pattern
   - Context extraction layers
   - Error pattern detection
   - LLM-powered analysis

3. **Configuration**

   - Zod schema validation
   - Type-safe configuration
   - Runtime configuration
   - Environment transforms
   - Error analysis settings:
     - Type confidence thresholds
     - Fix confidence thresholds
     - LLM interaction limits
     - Flakiness detection window
     - Optional retry and circuit breaker parameters

4. **Error Handling**

   - AppError base class
   - Context preservation
   - Error code system
   - Stage-specific handlers

5. **Type Safety**
   - Interface definitions
   - Type guards
   - Configuration types
   - Pipeline context types

## Implementation Roadmap

- [x] Launch summary analysis with clustering (severity/frequency)
- [x] Track error source files from `src/` directory
- [x] Implement cluster-based error detection
- [x] Add test hooks integration (before(all))
- [x] Add safe cluster handling (allow to fail, proceed processing)
- [x] Add team/service related info in summary report
- [x] Implement git-style diff in fix suggestions
- [ ] Improve TS strictness
- [ ] Add unit tests
- [ ] Add investigation based on retry/statistics/issue/history to help llm suggest fix
- [ ] expand type DefectCategory
- [ ] use AbortSignal (RunnableConfig support)
- [ ] Improve failure classification (test/service and API bugs vs. test flaws) with LLM, utilizing LangChain and Report Portal defect types:
  - [x] Configure Defect Type Thresholds: Set confidence thresholds for classification and analysis parameters.
  - [x] Implement LangChain Tools: Create tools for code access.
  - [ ] Create LangChain Agent: Define the agent with appropriate state and nodes.
  - [ ] Integrate Agent into Pipeline: Fetch error data, extract defect type, and invoke the agent.
  - [ ] Refactor Prompts: Use prompt templates and include defect type.
  - [ ] Implement Output Parsers: Use output parsers with a schema including error type.
  - [ ] Implement Memory: Add memory to the LangChain agent.
  - [ ] Implement Robust Error Handling: Add fallback mechanisms, circuit breakers, and a retry mechanism.
- [ ] Add logging layer
- [ ] TBD: try temperatures to make more deterministic answers
- [ ] Fix test numbers in report
- [ ] Add manager specific report
- [ ] TBD: add real worlds examples of test fixing/root cause investigation for better LLM understanding
- [ ] TBD: chain of drafts - for speed and token cost reduce
- [ ] TBD: allow llm ask for additional context (possibly error related context), MCP
- [ ] Prevent using external packages in fix suggestions
- [ ] Add SIGINT/SIGTERM handlers
- [ ] Improve LLM response normalization (md validation layer for reports consistency)
- [ ] TBD: Configure unique error thresholds
- [ ] Add post-processing and send stages
- [ ] Add ui test reporting
