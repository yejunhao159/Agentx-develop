/**
 * MCP Configuration API Routes
 *
 * GET    /api/mcp-configs - List user's MCP tool configurations
 * POST   /api/mcp-configs - Create new MCP tool configuration
 * GET    /api/mcp-configs/:id - Get MCP config details
 * PUT    /api/mcp-configs/:id - Update MCP config
 * DELETE /api/mcp-configs/:id - Delete MCP config
 * POST   /api/mcp-configs/:id/toggle - Toggle MCP config enabled/disabled
 */

import { Router } from "express";
import type { Request, Response } from "express";
import type {
  MCPConfigsListResponse,
  CreateMCPConfigRequest,
  UpdateMCPConfigRequest,
  MCPConfigResponse,
  MCPToolConfig,
} from "@deepractice-ai/agentx-app-shared";
import { createAuthMiddleware, getAuthenticatedUser } from "../auth/index.js";
import { AuthService } from "../auth/AuthService.js";
import { NotFoundErrors, ValidationErrors, sendError } from "../utils/errors.js";
import { createLogger } from "@deepractice-ai/agentx-common";
import type { AppRepository } from "../database/AppRepository.js";

const logger = createLogger("app/api/mcp-configs");

/**
 * Generate a unique MCP config ID
 */
function generateMCPConfigId(): string {
  return `mcp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Validate transport type
 */
function isValidTransportType(type: unknown): type is "stdio" | "sse" | "http" {
  return type === "stdio" || type === "sse" || type === "http";
}

/**
 * Create MCP configuration routes
 */
export function createMCPConfigRoutes(repository: AppRepository): Router {
  const router = Router();
  const authService = new AuthService(repository);
  const authMiddleware = createAuthMiddleware((token) => authService.validateToken(token));

  // All routes require authentication
  router.use(authMiddleware);

  /**
   * GET /api/mcp-configs
   * List user's MCP tool configurations
   */
  router.get("/", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);

      const configs = repository.findMCPConfigsByUserId(user.id);

      const response: MCPConfigsListResponse = {
        configs,
      };

      res.json(response);
    } catch (error) {
      logger.error("Failed to list MCP configs", { error });
      sendError(res, error as Error);
    }
  });

  /**
   * POST /api/mcp-configs
   * Create new MCP tool configuration
   */
  router.post("/", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const body = req.body as CreateMCPConfigRequest;

      // Validate required fields
      if (!body.name) {
        sendError(res, ValidationErrors.MISSING_FIELD("name"));
        return;
      }
      if (!body.transportType) {
        sendError(res, ValidationErrors.MISSING_FIELD("transportType"));
        return;
      }
      if (!isValidTransportType(body.transportType)) {
        sendError(res, ValidationErrors.INVALID_FORMAT("transportType", "stdio | sse | http"));
        return;
      }
      if (!body.config) {
        sendError(res, ValidationErrors.MISSING_FIELD("config"));
        return;
      }

      const now = Date.now();
      const config: MCPToolConfig = {
        id: generateMCPConfigId(),
        userId: user.id,
        name: body.name,
        description: body.description,
        transportType: body.transportType,
        config: body.config,
        enabled: body.enabled ?? true,
        createdAt: now,
        updatedAt: now,
      };

      repository.saveMCPConfig(config);

      logger.info("Created MCP config", {
        configId: config.id,
        userId: user.id,
        name: config.name,
      });

      const response: MCPConfigResponse = { config };
      res.status(201).json(response);
    } catch (error) {
      logger.error("Failed to create MCP config", { error });
      sendError(res, error as Error);
    }
  });

  /**
   * GET /api/mcp-configs/:id
   * Get MCP config details
   */
  router.get("/:id", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const configId = req.params.id;

      const config = repository.findMCPConfigById(configId);
      if (!config) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (config.userId !== user.id) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      const response: MCPConfigResponse = { config };
      res.json(response);
    } catch (error) {
      logger.error("Failed to get MCP config", { error, configId: req.params.id });
      sendError(res, error as Error);
    }
  });

  /**
   * PUT /api/mcp-configs/:id
   * Update MCP config
   */
  router.put("/:id", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const configId = req.params.id;
      const body = req.body as UpdateMCPConfigRequest;

      const existing = repository.findMCPConfigById(configId);
      if (!existing) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (existing.userId !== user.id) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      // Validate transport type if provided
      if (body.transportType && !isValidTransportType(body.transportType)) {
        sendError(res, ValidationErrors.INVALID_FORMAT("transportType", "stdio | sse | http"));
        return;
      }

      const success = repository.updateMCPConfig(configId, {
        name: body.name,
        description: body.description,
        transportType: body.transportType,
        config: body.config,
        enabled: body.enabled,
      });

      if (!success) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      const updatedConfig = repository.findMCPConfigById(configId)!;

      logger.info("Updated MCP config", { configId, userId: user.id });

      const response: MCPConfigResponse = { config: updatedConfig };
      res.json(response);
    } catch (error) {
      logger.error("Failed to update MCP config", { error, configId: req.params.id });
      sendError(res, error as Error);
    }
  });

  /**
   * DELETE /api/mcp-configs/:id
   * Delete MCP config
   */
  router.delete("/:id", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const configId = req.params.id;

      const config = repository.findMCPConfigById(configId);
      if (!config) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (config.userId !== user.id) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      repository.deleteMCPConfig(configId);

      logger.info("Deleted MCP config", { configId, userId: user.id });

      res.status(204).send();
    } catch (error) {
      logger.error("Failed to delete MCP config", { error, configId: req.params.id });
      sendError(res, error as Error);
    }
  });

  /**
   * POST /api/mcp-configs/:id/toggle
   * Toggle MCP config enabled/disabled
   */
  router.post("/:id/toggle", (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const configId = req.params.id;

      const config = repository.findMCPConfigById(configId);
      if (!config) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (config.userId !== user.id) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      const success = repository.toggleMCPConfig(configId);
      if (!success) {
        sendError(res, NotFoundErrors.MCP_CONFIG_NOT_FOUND);
        return;
      }

      const updatedConfig = repository.findMCPConfigById(configId)!;

      logger.info("Toggled MCP config", { configId, enabled: updatedConfig.enabled });

      const response: MCPConfigResponse = { config: updatedConfig };
      res.json(response);
    } catch (error) {
      logger.error("Failed to toggle MCP config", { error, configId: req.params.id });
      sendError(res, error as Error);
    }
  });

  return router;
}
