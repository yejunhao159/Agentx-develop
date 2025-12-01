/**
 * AgentX Application Server Entry Point
 *
 * Initializes all components and starts the Express server:
 * - Logger configuration
 * - Database initialization (AppRepository extends SQLiteRepository)
 * - AgentX platform initialization
 * - Express server with auth and API routes
 */

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { configureLogger, createLogger } from "./utils/logger.js";
import { initializeDatabase, closeDatabase } from "./database/index.js";
import { initializeAgentX, shutdownAgentX, getAgentX } from "./agentx/platform.js";
import { createApiRoutes } from "./api/index.js";
import type { AppRepository } from "./database/AppRepository.js";
import { createAgentXHandler, toExpressHandler } from "@deepractice-ai/agentx/server";

// Configure logger first
configureLogger();

const logger = createLogger("app/server");

// Environment configuration
const PORT = parseInt(process.env.PORT ?? "5200", 10);
const DB_PATH = process.env.DATABASE_PATH ?? "./data/app.db";
const NODE_ENV = process.env.NODE_ENV ?? "development";

/**
 * Create and configure Express application
 */
function createApp(repository: AppRepository): express.Application {
  const app = express();

  // Middleware
  app.use(express.json());
  app.use(cookieParser());
  app.use(
    cors({
      origin:
        NODE_ENV === "development"
          ? ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5200"]
          : false,
      credentials: true,
    })
  );

  // Health check endpoint
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: Date.now() });
  });

  // API info endpoint
  app.get("/api/info", (_req, res) => {
    res.json({
      name: "AgentX App Server",
      version: "0.1.0",
      environment: NODE_ENV,
    });
  });

  // Mount API routes
  app.use("/api", createApiRoutes(repository));

  return app;
}

/**
 * Mount AgentX HTTP handler
 * Must be called after AgentX is initialized
 */
function mountAgentXHandler(app: express.Application, repository: AppRepository): void {
  const agentx = getAgentX();

  // Create AgentX HTTP handler with repository
  const agentxHandler = createAgentXHandler(agentx, {
    basePath: "/agentx",
    repository,
    allowDynamicCreation: false, // Use existing agents only
  });

  // Mount to /agentx path using Express adapter
  app.use("/agentx", toExpressHandler(agentxHandler));

  logger.info("AgentX HTTP handler mounted", { path: "/agentx" });
}

/**
 * Graceful shutdown handler
 */
async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  try {
    // Shutdown AgentX platform
    await shutdownAgentX();

    // Close database
    closeDatabase();

    logger.info("Graceful shutdown complete");
    process.exit(0);
  } catch (error) {
    logger.error("Error during shutdown", { error });
    process.exit(1);
  }
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  logger.info("Starting AgentX Application Server", {
    port: PORT,
    dbPath: DB_PATH,
    nodeEnv: NODE_ENV,
  });

  try {
    // Initialize database (creates tables, seeds users)
    const repository = await initializeDatabase(DB_PATH);
    logger.info("Database initialized");

    // Initialize AgentX platform with our repository
    await initializeAgentX(repository);
    logger.info("AgentX platform initialized");

    // Create Express app
    const app = createApp(repository);

    // Mount AgentX HTTP handler (must be after platform initialization)
    mountAgentXHandler(app, repository);

    // Start server
    app.listen(PORT, () => {
      logger.info(`Server listening on port ${PORT}`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
      logger.info(`API info: http://localhost:${PORT}/api/info`);
      logger.info(`AgentX endpoint: http://localhost:${PORT}/agentx`);
    });

    // Setup graceful shutdown
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    logger.error("Failed to start server", { error });
    process.exit(1);
  }
}

// Run main
main();
