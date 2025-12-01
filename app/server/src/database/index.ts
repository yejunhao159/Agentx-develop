/**
 * Database module - Initialization and access
 *
 * Uses AppRepository which extends AgentX SQLiteRepository
 */

import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { AppRepository } from "./AppRepository.js";
import { seedUsers } from "./seeds.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("app/database");

let repository: AppRepository | null = null;

/**
 * Initialize database connection and run seeds
 */
export async function initializeDatabase(dbPath: string): Promise<AppRepository> {
  if (repository) {
    logger.warn("Database already initialized, returning existing instance");
    return repository;
  }

  // Ensure data directory exists
  const dataDir = dirname(dbPath);
  if (!existsSync(dataDir)) {
    logger.info("Creating data directory", { path: dataDir });
    mkdirSync(dataDir, { recursive: true });
  }

  logger.info("Initializing database", { path: dbPath });

  // Create repository (extends AgentX SQLiteRepository)
  repository = new AppRepository(dbPath);

  // Seed preset users
  await seedUsers(repository);

  logger.info("Database initialized successfully");

  return repository;
}

/**
 * Get the database repository instance
 */
export function getRepository(): AppRepository {
  if (!repository) {
    throw new Error("Database not initialized. Call initializeDatabase() first.");
  }
  return repository;
}

/**
 * Close database connection
 */
export function closeDatabase(): void {
  if (repository) {
    repository.close();
    repository = null;
    logger.info("Database connection closed");
  }
}

export { AppRepository } from "./AppRepository.js";
