import { AppConfig, Config } from '../config/config.js';
import { AppLogger } from '../logger.js';
import { LaunchProcessor } from './launch-processor.js';
import { IWriter } from '../common/interfaces.js';
import pLimit from 'p-limit';
import * as path from 'path';
import {
  IMultiLaunchSummaryGenerator,
  ManagerReportInput,
  ProcessMultiLaunchOutput,
  IndividualLaunchResult
} from './types.js';

type ConcurrencyLimiter = ReturnType<typeof pLimit>;

/**
 * Processes multiple launches concurrently while managing resources and generating reports
 */
export class MultiLaunchProcessor {

  constructor(
    private readonly config: Config,
    private readonly logger: AppLogger,
    private readonly launchProcessor: LaunchProcessor,
    private readonly summaryGenerator: IMultiLaunchSummaryGenerator,
    private readonly reportWriter: IWriter<ManagerReportInput>,
  ) {
  }

  /**
   * Processes multiple launches concurrently and generates a manager report
   * @param launchIds Array of launch IDs to process
   * @returns Processing result including status and statistics
   */
  async process(launchIds: string[]): Promise<ProcessMultiLaunchOutput> {
    this.logger.info(
      `MultiLaunchProcessor: Starting processing for ${launchIds.length} launches.`,
    );
    // Initialize concurrency limiter from config
    const concurrency = this.config.getLaunchProcessingConcurrency();
    const limit = pLimit(concurrency);
    const results: IndividualLaunchResult[] = [];
    const errors: Array<{ launchId: string; error: string }> = [];
    let processedCount = 0;
    let failedCount = 0;

    const processingPromises = launchIds.map((launchId) =>
      limit(async () => {
        try {
          this.logger.info(`Processing launch ID: ${launchId}`);
          const singleLaunchOutput = await this.launchProcessor.process(launchId);
          
          results.push({
            launchId: singleLaunchOutput.launchId,
            teamName: singleLaunchOutput.teamName,
            conciseSummary: singleLaunchOutput.conciseSummary,
            status: 'success',
          });
          processedCount++;
          
          this.logger.info(`Successfully processed launch ID: ${launchId}`);
        } catch (error: any) {
          this.logger.error(`Error processing launch ID: ${launchId}`, error);
          results.push({
            launchId,
            teamName: 'Unknown',
            conciseSummary: 'Failed to process.',
            status: 'error',
            error: error.message || 'Unknown error',
          });
          errors.push({ launchId, error: error.message || 'Unknown error' });
          failedCount++;
        }
      }),
    );

    await Promise.all(processingPromises);

    let managerSummary = 'Summary generation failed or not applicable.';
    let llmSummaryData = null;
    
    if (results.length > 0) {
      try {
        llmSummaryData = await this.summaryGenerator.generate(results);
        managerSummary = llmSummaryData.overallSummary;
      } catch (summaryError: unknown) {
        const error = summaryError instanceof Error ? summaryError : new Error('Unknown error in summary generation');
        this.logger.error('Failed to generate manager summary', error);
      }
    }
    
    const currentDate = new Date().toISOString();
    
    const reportInput: ManagerReportInput = {
      processedLaunches: results,
      totalLaunches: launchIds.length,
      successfulLaunches: processedCount,
      failedLaunches: failedCount,
      managerSummary,
      llmSummaryData: llmSummaryData!,
      currentDate,
    };

    try {
      await this.reportWriter.write(reportInput);
    } catch (writeError: any) {
      this.logger.error('Failed to write manager report', writeError);
    }

    const overallStatus =
      failedCount === 0
        ? 'completed'
        : failedCount === launchIds.length
          ? 'failed'
          : 'partial_success';

    this.logger.info(
      `MultiLaunchProcessor: Finished processing. Status: ${overallStatus}, ` +
      `Processed: ${processedCount}, Failed: ${failedCount}`,
    );

    return {
      status: overallStatus,
      processedCount,
      failedCount,
      errors,
    };
  }
}