import { HumanMessage } from '@langchain/core/messages';
import { END } from '@langchain/langgraph'; // Import END
import { ReportPortalClient } from '../../../rp/client.js';
import {
  AgentState,
  INode,
  DefectCategory,
  ReportPortalDefectCategory,
} from '../../types.js';
import { Config } from '../../../config/config.js'; // Import Config
import { GET_INITIAL_CONTEXT } from '../node-names.js';
import { AppLogger } from '../../../logger.js';

export class GetRpDataNode implements INode {
  private rpIssueTypeMapping: Record<string, ReportPortalDefectCategory>;

  // Inject dependencies via constructor
  constructor(
    private readonly logger: AppLogger,
    private rpClient: ReportPortalClient,
    private config: Config, // Inject Config
  ) {
    this.rpIssueTypeMapping = config.getRpIssueTypeMapping();
  }

  private cleanDescription(description: string | undefined): string {
    if (!description) return '';
    return description.replace(/^```error\n/, '').replace(/\n```$/, '');
  }

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    if (!state.launchId || !state.clusterId) {
      this.logger.error(
        {
          component: 'GetRpDataNode',
          clusterId: state.clusterId,
          launchId: state.launchId,
        },
        'Missing launchId or clusterId',
      );
      return { next: END };
    }

    try {
      const errors = await this.rpClient.getClusterErrors(
        state.launchId,
        state.clusterId,
      );

      if (!errors.length) {
        this.logger.warn(
          {
            component: 'GetRpDataNode',
            clusterId: state.clusterId,
          },
          'No errors found',
        );
        return { next: END };
      }

      const firstError = errors[0];
      const cleanedDescription = this.cleanDescription(firstError.description);
      const similarTests = errors.slice(1).map(error => error.name);

      let errorType: ReportPortalDefectCategory | undefined;
      let errorTypeConfidence = 0;

      if (firstError.issue?.issueType) {
        const mappedType = this.rpIssueTypeMapping[firstError.issue.issueType];
        if (mappedType) {
          errorType = mappedType;
          // Set confidence to 1 for known defect types except 'To Investigate'
          errorTypeConfidence = mappedType === 'To Investigate' ? 0 : 1;
        }
      }

      const result = {
        testName: firstError.name,
        suiteName: firstError.pathNames?.itemPaths?.[0]?.name ?? '',
        errorStack: cleanedDescription,
        errorType: errorType, // Set the high-level RP type
        granularErrorType: undefined, // Initialize granular type
        errorTypeConfidence, // Set based on error type
        issueComment: firstError.issue?.comment,
        similarTests,
        testItemId: firstError.id,
        next: GET_INITIAL_CONTEXT,
      };

      return result;
    } catch (error) {
      this.logger.error(
        {
          component: 'GetRpDataNode',
          clusterId: state.clusterId,
          err: error,
        },
        'Error fetching RP data',
      );
      return { next: END };
    }
  }
}
