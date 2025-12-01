/**
 * Logger utilities - Reuses @deepractice-ai/agentx-common
 *
 * Uses the same logging infrastructure as AgentX packages.
 */

import {
  createLogger as createAgentxLogger,
  ConsoleLogger,
  LoggerFactoryImpl,
  LogLevel,
} from "@deepractice-ai/agentx-common";

/**
 * Configure logger based on environment
 *
 * Should be called once at application startup.
 */
export function configureLogger(): void {
  const logLevelEnv = process.env.LOG_LEVEL?.toLowerCase() ?? "info";

  let defaultLevel: LogLevel;
  switch (logLevelEnv) {
    case "debug":
      defaultLevel = LogLevel.DEBUG;
      break;
    case "warn":
      defaultLevel = LogLevel.WARN;
      break;
    case "error":
      defaultLevel = LogLevel.ERROR;
      break;
    case "info":
    default:
      defaultLevel = LogLevel.INFO;
      break;
  }

  // Configure the logger factory using static method
  LoggerFactoryImpl.configure({
    defaultLevel,
    defaultImplementation: (name: string) => new ConsoleLogger(name, { level: defaultLevel }),
  });
}

/**
 * Create a logger instance with hierarchical naming
 *
 * @param name - Logger name using "/" separator (e.g., "app/auth/AuthService")
 */
export function createLogger(name: string) {
  return createAgentxLogger(name);
}

export { LogLevel };
