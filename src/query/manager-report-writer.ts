import { IWriter } from '../common/interfaces.js';
import { Config } from '../config/config.js';
import { AppLogger } from '../logger.js';
import { ReportService } from '../reporting/report.service.js';
import { IFileSystem } from '../processors/types.js';
import * as path from 'path';
import { ManagerReportInput } from './types.js';

/**
 * Manages writing manager reports using templates and file system operations
 */
export class ManagerReportWriter implements IWriter<ManagerReportInput> {
  private readonly outputDir: string;
  private readonly baseFileName: string;
  private readonly templatePath: string;

  constructor(
    private readonly config: Config,
    private readonly logger: AppLogger,
    private readonly reportService: ReportService,
    private readonly fs: IFileSystem,
  ) {
    this.outputDir = this.config.getReportsOutputDir();
    this.templatePath = this.config.get('output').managerReportTemplatePath;
    this.baseFileName = this.config.getManagerReportBaseFileName();
  }

  /**
   * Writes a manager report to the filesystem using the manager-report.hbs template
   * @param data Input data for the manager report
   * @throws Error if template rendering or file writing fails
   */
  async write(data: ManagerReportInput): Promise<void> {
    this.logger.info(
      `ManagerReportWriter: Generating manager report for ${data.processedLaunches.length} launches.`,
    );

    try {
      // Add Date to the context for the template
      const contextWithDate = {
        ...data,
        now: new Date().toISOString(),
      };

      const reportContent = await this.reportService.renderManagerReport(contextWithDate);

      const fileName = `${this.baseFileName}.md`;
      
      await this.fs.ensureDir(this.outputDir);
      const reportPath = path.join(this.outputDir, fileName);
      
      await this.fs.writeFile(reportPath, reportContent);
      this.logger.info(`Manager report saved to ${reportPath}`);
    } catch (error) {
      this.logger.error('ManagerReportWriter: Failed to write manager report', error);
      throw error;
    }
  }
}