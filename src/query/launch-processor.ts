import { AppLogger } from '../logger.js';
import { AgentState, LaunchResult, LaunchReportInput, LaunchDetails } from './types.js';
import { ReportPortalClient } from '../rp/client.js';
import { LaunchSummaryGenerator } from './launch-summary-generator.js';
import { ClusterProcessor } from './cluster-processor.js';
import { Config } from '../config/config.js';
import { IWriter } from '../common/interfaces.js';
import { TOKENS } from '../di/container.js';
import pLimit from 'p-limit';

/**
 * Processes launch data, coordinating cluster analysis and report generation.
 * Follows Single Responsibility Principle by orchestrating the launch processing flow.
 */
export class LaunchProcessor {
  constructor(
    private readonly logger: AppLogger,
    private readonly rpClient: ReportPortalClient,
    private readonly clusterProcessor: ClusterProcessor,
    private readonly launchSummaryGenerator: LaunchSummaryGenerator,
    private readonly launchReportWriter: IWriter<LaunchReportInput>,
    private readonly config: Config,
  ) {}

  async process(launchId: string): Promise<LaunchResult> {
    this.logger.debug({ launchId }, 'Starting launch processing');
    try {
      const launchDetails = await this.rpClient.getLaunchDetails(launchId);
      const teamName = this.extractTeamName(launchDetails.name);
      const clusterDefinitions = await this.rpClient.clusters(launchId);
      
      const concurrencyLimit = this.config.get('analysis').clusterProcessingConcurrency;
      const limit = pLimit(concurrencyLimit);
      
      this.logger.info(
        { concurrencyLimit },
        'Initializing cluster processing with concurrency limit'
      );

      const agentStatesPromises = clusterDefinitions.map(clusterDef =>
        limit(() => this.clusterProcessor.processCluster(launchId, clusterDef.id))
      );

      const agentStates = await Promise.all(agentStatesPromises);
      const { conciseSummary, detailedSummaryData } = await this.launchSummaryGenerator.generate(agentStates.flat(), launchDetails);

      const reportInput: LaunchReportInput = {
        launchId,
        teamName,
        launchDetails: { ...launchDetails, id: launchId },
        agentStates: agentStates.flat(),
        detailedSummaryData,
      };

      await this.launchReportWriter.write(reportInput);

      this.logger.debug({ launchId }, 'Launch processing completed');
      return { launchId, teamName, conciseSummary };
    } catch (error) {
      this.logger.error({
        launchId,
        error: error instanceof Error ? error : { message: 'Unknown error' }
      }, 'Launch processing failed');
      throw error;
    }
  }

  private extractTeamName(launchName: string): string {
    return launchName.split('-')[0] || 'unknown';
  }
}
