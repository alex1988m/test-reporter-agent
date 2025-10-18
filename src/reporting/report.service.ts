import Handlebars from 'handlebars';
import type { Config } from '../config/config.js';
import type { IFileSystem } from '../processors/types.js';
import type { AppLogger } from '../logger.js';
import type { AgentState, LaunchReportInput, ManagerReportInput } from '../query/types.js';

interface CodeChange {
  file: string;
  changes: Array<{ original: string; updated: string }>;
}

export class ReportService {

  constructor(
    private readonly fs: IFileSystem,
    private readonly config: Config,
    private readonly logger: AppLogger,
  ) {
    this.logger = logger;
    this.fs = fs;
    this.config = config;
    this.registerHelpers();
  }

  private registerHelpers(): void {
    Handlebars.registerHelper('rpTestItemLink', (launchId?: string | number, testItemId?: string | number) => {
      const { url, project } = this.config.get('reportPortal');
      
      if (!url || !project || !launchId || !testItemId) {
        return '';
      }

      const fullUrl = `${url.replace('/api/v1', '')}/ui/#${project}/launches/all/${launchId}/${testItemId}`;
      return `[View in Report Portal](${fullUrl})`;
    });

    Handlebars.registerHelper('formatConfidence', (confidence?: number) => {
      return confidence !== undefined
        ? `${(confidence * 100).toFixed(1)}%`
        : 'N/A';
    });
    
    Handlebars.registerHelper('eq', (a, b) => a === b);

    Handlebars.registerHelper(
      'formatCodeChanges',
      (codeChanges?: CodeChange[]) => {
        if (!codeChanges?.length) {
          return 'No code changes suggested';
        }

        return codeChanges
          .map(fileChange => {
            const changes = fileChange.changes
              .map(
                change =>
                  `// 📄 File: ${fileChange.file}\n\n` +
                  '// Original:\n' +
                  `${change.original}\n\n` +
                  '// Updated:\n' +
                  `${change.updated}\n\n` +
                  '---',
              )
              .join('\n\n');

            return `\`\`\`typescript\n${changes}\n\`\`\``;
          })
          .join('\n\n');
      },
    );

    Handlebars.registerHelper('or', function (val1: unknown, val2: unknown): boolean {
      const isVal1Truthy = !!val1 && (Array.isArray(val1) ? val1.length > 0 : true) && (typeof val1 === 'string' ? val1.trim() !== '' : true);
      const isVal2Truthy = !!val2 && (Array.isArray(val2) ? val2.length > 0 : true) && (typeof val2 === 'string' ? val2.trim() !== '' : true);
      return isVal1Truthy || isVal2Truthy;
    });
  }

  private async _renderFromPath(templatePath: string, context: unknown): Promise<string> {
    this.logger.debug({ templatePath }, 'Rendering template from path');
    try {
      const templateContent = await this.fs.readFile(templatePath);
      const compiledTemplate = Handlebars.compile(templateContent);
      const renderedContent = compiledTemplate(context);
      this.logger.debug({ templatePath }, 'Template rendered successfully');
      return renderedContent;
    } catch (error) {
      const err = error as Error;
      this.logger.error({ err, templatePath }, 'Failed to render template from path');
      throw new Error(`Failed to render template ${templatePath}: ${err.message}`);
    }
  }

  public async renderClusterReport(state: AgentState): Promise<string> {
    const templatePath = this.config.get('output').clusterReportTemplatePath;
    this.logger.info(
      { launchId: state.launchId, clusterId: state.clusterId, templatePath },
      'Rendering cluster report',
    );
    return this._renderFromPath(templatePath, state);
  }

  public async renderLaunchReport(context: LaunchReportInput): Promise<string> {
    const templatePath = this.config.get('output').launchReportTemplatePath;
    this.logger.info(
      { launchId: context.launchId, teamName: context.teamName, templatePath },
      'Rendering launch report',
    );
    const contextWithDate = { ...context, currentDate: new Date().toISOString() };
    return this._renderFromPath(templatePath, contextWithDate);
  }

  public async renderManagerReport(context: ManagerReportInput): Promise<string> {
    const templatePath = this.config.get('output').managerReportTemplatePath;
    this.logger.info(
      { processedLaunches: context.processedLaunches.length },
      'Rendering manager report',
    );
    const contextWithDate = { ...context, currentDate: new Date().toISOString() };
    return this._renderFromPath(templatePath, contextWithDate);
  }
}