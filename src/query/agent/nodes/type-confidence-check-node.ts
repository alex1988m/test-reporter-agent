import { Config } from '../../../config/config.js';
import { AgentState } from '../../types.js';
import {
  ANALYZE_ERROR_AND_SUGGEST_FIX,
  RETRY_CHECK_DEFECT_TYPE,
} from '../node-names.js';

export class TypeConfidenceCheckNode {
  constructor(private config: Config) {}

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const threshold = this.config.get('analysis').typeConfidenceThreshold;
    const confidence = state.errorTypeConfidence ?? 0;

    return {
      next:
        confidence >= threshold
          ? ANALYZE_ERROR_AND_SUGGEST_FIX
          : RETRY_CHECK_DEFECT_TYPE,
    };
  }
}
