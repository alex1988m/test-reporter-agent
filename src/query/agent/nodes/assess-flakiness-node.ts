import { Config } from '../../../config/config.js';
import { ReportPortalClient } from '../../../rp/client.js';
import { AgentState, INode } from '../../types.js';
import { ReportPortalHistoryItem } from '../../../rp/client.js';
import { DETERMINE_DEFECT_TYPE } from '../node-names.js';
import { AppLogger } from '../../../logger.js';

interface FlakinessConfig {
  historyWindow: number;
  unstablePercentageThreshold: number;
}

export class AssessFlakinessNode implements INode {
  private readonly flakinessConfig: FlakinessConfig;

  constructor(
    private readonly logger: AppLogger,
    private config: Config,
    private rpClient: ReportPortalClient,
  ) {
    const analysisConfig = this.config.get('analysis');
    this.flakinessConfig = {
      historyWindow: analysisConfig.flakinessHistoryWindow,
      unstablePercentageThreshold: analysisConfig.flakinessUnstablePercentageThreshold,
    };
  }

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    if (!state.testItemId) {
      this.logger.warn(
        {
          component: 'AssessFlakinessNode',
          clusterId: state.clusterId,
        },
        'testItemId is missing from state',
      );
      return { isFlaky: false, next: DETERMINE_DEFECT_TYPE };
    }

    try {
      const history = await this.rpClient.getItemHistory(
        state.testItemId,
        this.flakinessConfig.historyWindow,
      );

      if (history.length === 0) {
        return { isFlaky: false, next: DETERMINE_DEFECT_TYPE };
      }

      let unstableRunCount = 0;

      for (let i = 0; i < history.length; i++) {
        const currentRun = history[i];
        let isCurrentRunUnstable = false;

        // Check for retries
        if (currentRun.retries && currentRun.retries.length > 0) {
          isCurrentRunUnstable = true;
        }

        // Check for status changes
        if (i > 0 && currentRun.status !== history[i - 1].status) {
          isCurrentRunUnstable = true;
        }

        if (isCurrentRunUnstable) {
          unstableRunCount++;
        }
      }

      const unstablePercentage = (unstableRunCount / history.length) * 100;
      const isFlaky = unstablePercentage >= this.flakinessConfig.unstablePercentageThreshold;

      const result = {
        isFlaky,
        unstableRunsPercentage: unstablePercentage,
        next: DETERMINE_DEFECT_TYPE,
      };

      return result;
    } catch (error) {
      this.logger.error(
        {
          component: 'AssessFlakinessNode',
          clusterId: state.clusterId,
          err: error,
        },
        'Error assessing flakiness',
      );
      return {
        isFlaky: false,
        next: DETERMINE_DEFECT_TYPE,
      };
    }
  }
}
