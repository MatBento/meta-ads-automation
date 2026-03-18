import pino from 'pino';
import path from 'path';
import fs from 'fs';

const logsDir = path.resolve('output/logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

const logFile = path.join(logsDir, `app-${new Date().toISOString().split('T')[0]}.log`);

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    targets: [
      // Console com formatacao legivel
      {
        target: 'pino/file',
        options: { destination: 1 }, // stdout
        level: process.env.LOG_LEVEL || 'info',
      },
      // Arquivo de log
      {
        target: 'pino/file',
        options: { destination: logFile },
        level: 'debug',
      },
    ],
  },
});

// Child loggers para cada modulo
export const logMeta = logger.child({ module: 'meta-api' });
export const logOptimizer = logger.child({ module: 'optimizer' });
export const logMonitor = logger.child({ module: 'monitor' });
export const logFatigue = logger.child({ module: 'fatigue' });
export const logBudget = logger.child({ module: 'budget' });
export const logUpload = logger.child({ module: 'upload' });
export const logDeploy = logger.child({ module: 'deploy' });
export const logReport = logger.child({ module: 'report' });
export const logDashboard = logger.child({ module: 'dashboard' });
export const logToken = logger.child({ module: 'token' });
