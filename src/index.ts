import 'source-map-support/register.js';
import { App } from './app.js';
import { container } from './di/index.js';
import { TOKENS } from './di/container.js';
import type { AppLogger } from './logger.js';

const logger = container.resolve<AppLogger>(TOKENS.AppLogger);

async function main() {
  logger.info('Starting application');

  try {
    const app = container.resolve<App>(TOKENS.App);
    // await app.processFiles(process.env.FOLDER!);

    const launchId = '15235'; //Skyline
    // const launchId = '15176'; //DL
    // const launchId = '15182'; //M5
    // const launchId = '15390'; //Tatra
    // const launchId = '15389'; //Camaro

    await app.processLaunch(launchId);
    logger.info('Application completed successfully');
  } catch (error) {
    logger.fatal({ error }, 'Application terminated with fatal error');
    process.exit(1);
  }
}

main().catch(error => {
  logger.fatal({ error }, 'Unhandled application error');
  process.exit(1);
});
