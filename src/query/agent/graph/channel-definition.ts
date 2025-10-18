import { Config } from '../../../config/config.js';
import {
  AgentState,
  ChannelReducer,
  DefectCategory,
  InitialContext,
  ToolCall,
} from '../../types.js';
import { BaseMessage } from '@langchain/core/messages';

export class ChannelDefinition {
  constructor(private config: Config) {}

  private createSimpleReplaceReducer<T>(): ChannelReducer<T> {
    return (_currentState: T, newValue: T): T => newValue;
  }

  getChannels() {
    return {
      messages: {
        reducer: (
          state: BaseMessage[],
          value: BaseMessage | BaseMessage[],
        ): BaseMessage[] => {
          const messagesToAdd = Array.isArray(value) ? value : [value];
          return state.concat(messagesToAdd);
        },
        default: () => [],
      },
      errorStack: {
        reducer: this.createSimpleReplaceReducer<string>(),
        default: () => '',
      },
      isFlaky: {
        reducer: this.createSimpleReplaceReducer<boolean | undefined>(),
        default: () => false,
      },
      launchId: {
        reducer: this.createSimpleReplaceReducer<string>(),
        default: () => '',
      },
      clusterId: {
        reducer: this.createSimpleReplaceReducer<string>(),
        default: () => '',
      },
      retriesRemaining: {
        reducer: (
          state: AgentState['retriesRemaining'],
          value: AgentState['retriesRemaining'],
        ) => value,
        default: () => ({
          defectType: this.config.get('analysis').maxLLMInteractions,
          fixSuggestion: this.config.get('analysis').maxLLMInteractions,
        }),
      },
      errorType: {
        reducer: this.createSimpleReplaceReducer<AgentState['errorType']>(),
        default: (): AgentState['errorType'] => 'To Investigate',
      },
      errorTypeConfidence: {
        reducer: this.createSimpleReplaceReducer<number | undefined>(),
        default: () => 0,
      },
      fixSuggestion: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => '',
      },
      fixConfidence: {
        reducer: this.createSimpleReplaceReducer<number | undefined>(),
        default: () => 0,
      },
      initialContext: {
        reducer: this.createSimpleReplaceReducer<InitialContext | undefined>(),
        default: () => undefined,
      },
      additionalContext: {
        reducer: this.createSimpleReplaceReducer<string[] | undefined>(),
        default: () => [],
      },
      requestedToolCalls: {
        reducer: this.createSimpleReplaceReducer<ToolCall[] | undefined>(),
        default: () => undefined,
      },
      next: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
      error: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
      testName: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => '',
      },
      suiteName: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => '',
      },
      issueComment: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => '',
      },
      similarTests: {
        reducer: this.createSimpleReplaceReducer<string[] | undefined>(),
        default: () => [],
      },
      testItemId: {
        reducer: this.createSimpleReplaceReducer<number | undefined>(),
        default: () => undefined,
      },
      lastParsedResponseType: {
        reducer: this.createSimpleReplaceReducer<
          'defect' | 'fix' | undefined
        >(),
        default: () => undefined,
      },
      testPurpose: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
      primaryFailureCause: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
      secondaryFailureCauses: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
      fixRationale: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
      preventionStrategy: {
        reducer: this.createSimpleReplaceReducer<AgentState['preventionStrategy']>(),
        default: () => [],
      },
      granularErrorType: {
        reducer: this.createSimpleReplaceReducer<AgentState['granularErrorType']>(),
        default: () => undefined,
      },
      errorTypeRationale: {
        reducer: this.createSimpleReplaceReducer<AgentState['errorTypeRationale']>(),
        default: () => undefined,
      },
      defectTypeLowConfidenceReason: {
        reducer: this.createSimpleReplaceReducer<AgentState['defectTypeLowConfidenceReason']>(),
        default: () => undefined,
      },
      fixSuggestionLowConfidenceReason: {
        reducer: this.createSimpleReplaceReducer<AgentState['fixSuggestionLowConfidenceReason']>(),
        default: () => undefined,
      },
      fixTarget: {
        reducer: this.createSimpleReplaceReducer<AgentState['fixTarget']>(),
        default: () => undefined,
      },
      fixNature: {
        reducer: this.createSimpleReplaceReducer<AgentState['fixNature']>(),
        default: () => undefined,
      },
      codeChanges: {
        reducer: this.createSimpleReplaceReducer<AgentState['codeChanges']>(),
        default: () => undefined,
      },
      finalReport: {
        reducer: this.createSimpleReplaceReducer<string | undefined>(),
        default: () => undefined,
      },
    };
  }
}
