import path from 'path';
import type { AppLogger } from '../logger.js';
import type { ReportService } from '../reporting/report.service.js';
import type { LaunchReportInput } from './types.js';
import type { IWriter } from '../common/interfaces.js';
import { IFileSystem } from '../processors/types.js';
import { Config } from '../config/config.js';

export class LaunchReportWriter implements IWriter<LaunchReportInput> {
  constructor(
    private readonly logger: AppLogger,
    private readonly config: Config,
    private readonly reportService: ReportService,
    private readonly fs: IFileSystem,
  ) {}

  public async write(data: LaunchReportInput): Promise<void> {
    this.logger.info(
      { launchId: data.launchId, teamName: data.teamName },
      'Preparing to write launch report',
    );

    const reportContent = await this.reportService.renderLaunchReport(data);

    const outputDir = this.config.getReportsOutputDir();
    const reportFileName = `${data.teamName}-report-launch-${data.launchId}.md`;
    const reportFilePath = path.join(outputDir, reportFileName);

    try {
      await this.fs.ensureDir(outputDir);
      await this.fs.writeFile(reportFilePath, reportContent);
      this.logger.info(
        { path: reportFilePath },
        'Launch report saved successfully',
      );
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        { err, outputPath: reportFilePath },
        'Error saving launch report',
      );
      throw new Error(
        `Failed to save launch report to ${reportFilePath}: ${err.message}`,
      );
    }
  }
}
