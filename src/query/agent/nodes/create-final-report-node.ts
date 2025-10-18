import { END } from '@langchain/langgraph';
import { IFileSystem } from '../../../processors/types.js';
import { AgentState, INode } from '../../types.js';
import { AppLogger } from '../../../logger.js';
import { ReportService } from '../../../reporting/report.service.js';

export class CreateFinalReportNode implements INode {
  constructor(
    private readonly fs: IFileSystem,
    private readonly logger: AppLogger,
    private readonly reportService: ReportService,
  ) {}

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    try {
      const finalReport = await this.reportService.renderClusterReport(state);

      return {
        finalReport,
        next: END,
      };
    } catch (error) {
      this.logger.error({ err: error }, 'Error generating final report');
      return {
        finalReport: 'Error generating report',
        next: END,
      };
    }
  }
}
