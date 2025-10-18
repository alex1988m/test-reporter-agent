import { pino, LoggerOptions, Logger as PinoLogger } from 'pino';

type AppLogger = PinoLogger;

class Logger {
  private readonly logger: AppLogger;

  constructor() {
    const transport = {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss',
        ignore: 'pid,hostname',
      },
    };

    const options: LoggerOptions = {
      level: 'debug',
      transport,
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: {
        paths: [
          'err.context.config.*',
          'err.context.dbUri',
          '*.password',
          '*.token',
          '*.apiKey',
          '*.secret',
        ],
        censor: '[REDACTED]',
      },
    };

    this.logger = pino(options) as AppLogger;
  }

  getLogger(): AppLogger {
    return this.logger;
  }
}

export { Logger, AppLogger };
