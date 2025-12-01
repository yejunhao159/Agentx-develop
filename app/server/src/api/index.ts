/**
 * API Routes Module
 *
 * Assembles all API routes into a single router.
 */

import { Router } from "express";
import type { AppRepository } from "../database/AppRepository.js";
import { createAuthRoutes } from "./auth.js";
import { createConversationRoutes } from "./conversations.js";
import { createMCPConfigRoutes } from "./mcp-configs.js";
import { createChatRoutes } from "./chat.js";

/**
 * Create all API routes
 */
export function createApiRoutes(repository: AppRepository): Router {
  const router = Router();

  // Mount route modules
  router.use("/auth", createAuthRoutes(repository));
  router.use("/conversations", createConversationRoutes(repository));
  router.use("/mcp-configs", createMCPConfigRoutes(repository));

  // Chat routes (SSE + messages) - needs auth (handled internally)
  router.use("/conversations", createChatRoutes(repository));

  return router;
}
