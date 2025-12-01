/**
 * Conversation API Routes
 *
 * GET    /api/conversations - List user's conversations
 * POST   /api/conversations - Create new conversation
 * GET    /api/conversations/:id - Get conversation details
 * DELETE /api/conversations/:id - Delete conversation
 * PATCH  /api/conversations/:id/title - Update conversation title
 */

import { Router } from "express";
import type { Request, Response } from "express";
import type {
  ConversationsListResponse,
  ConversationSummary,
  UpdateTitleRequest,
} from "@deepractice-ai/agentx-app-shared";
import { createAuthMiddleware, getAuthenticatedUser } from "../auth/index.js";
import { AuthService } from "../auth/AuthService.js";
import { NotFoundErrors, ValidationErrors, sendError, AppError } from "../utils/errors.js";
import { getAgentX, DefaultClaudeAgent } from "../agentx/platform.js";
import { createLogger } from "@deepractice-ai/agentx-common";
import type { AppRepository } from "../database/AppRepository.js";

const logger = createLogger("app/api/conversations");

/**
 * Create conversation routes
 */
export function createConversationRoutes(repository: AppRepository): Router {
  const router = Router();
  const authService = new AuthService(repository);
  const authMiddleware = createAuthMiddleware((token) => authService.validateToken(token));

  // All routes require authentication
  router.use(authMiddleware);

  /**
   * GET /api/conversations
   * List user's conversations
   */
  router.get("/", async (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const agentx = getAgentX();

      // Get sessions for this user
      const sessions = await agentx.sessions.listByUser(user.id);

      // Convert to conversation summaries
      const conversations: ConversationSummary[] = sessions.map((session) => ({
        id: session.sessionId,
        title: session.title ?? "New Conversation",
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        lastMessage: undefined, // TODO: Get from messages
      }));

      const response: ConversationsListResponse = {
        conversations,
      };

      res.json(response);
    } catch (error) {
      logger.error("Failed to list conversations", { error });
      sendError(res, error as Error);
    }
  });

  /**
   * POST /api/conversations
   * Create new conversation
   */
  router.post("/", async (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const agentx = getAgentX();

      // Get MetaImage for default agent definition
      const metaImage = await agentx.images.getMetaImage(DefaultClaudeAgent.name);
      if (!metaImage) {
        throw new AppError(
          "DEFINITION_NOT_FOUND",
          `Definition '${DefaultClaudeAgent.name}' not found`,
          500,
          "server"
        );
      }

      // Create session for this user
      const session = await agentx.sessions.create(metaImage.imageId, user.id);

      logger.info("Created new conversation", { sessionId: session.sessionId, userId: user.id });

      const conversation: ConversationSummary = {
        id: session.sessionId,
        title: session.title ?? "New Conversation",
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      };

      res.status(201).json(conversation);
    } catch (error) {
      logger.error("Failed to create conversation", { error });
      sendError(res, error as Error);
    }
  });

  /**
   * GET /api/conversations/:id
   * Get conversation details
   */
  router.get("/:id", async (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const sessionId = req.params.id;
      const agentx = getAgentX();

      const session = await agentx.sessions.get(sessionId);
      if (!session) {
        sendError(res, NotFoundErrors.SESSION_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (session.userId !== user.id) {
        sendError(res, NotFoundErrors.SESSION_NOT_FOUND); // Return 404 to avoid info leak
        return;
      }

      // Get messages for this session (method on session object)
      const messages = await session.getMessages();

      res.json({
        id: session.sessionId,
        title: session.title ?? "New Conversation",
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        messages: messages ?? [],
      });
    } catch (error) {
      logger.error("Failed to get conversation", { error, sessionId: req.params.id });
      sendError(res, error as Error);
    }
  });

  /**
   * DELETE /api/conversations/:id
   * Delete conversation
   */
  router.delete("/:id", async (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const sessionId = req.params.id;
      const agentx = getAgentX();

      const session = await agentx.sessions.get(sessionId);
      if (!session) {
        sendError(res, NotFoundErrors.SESSION_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (session.userId !== user.id) {
        sendError(res, NotFoundErrors.SESSION_NOT_FOUND);
        return;
      }

      await agentx.sessions.destroy(sessionId);

      logger.info("Deleted conversation", { sessionId, userId: user.id });

      res.status(204).send();
    } catch (error) {
      logger.error("Failed to delete conversation", { error, sessionId: req.params.id });
      sendError(res, error as Error);
    }
  });

  /**
   * PATCH /api/conversations/:id/title
   * Update conversation title
   */
  router.patch("/:id/title", async (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const sessionId = req.params.id;
      const body = req.body as UpdateTitleRequest;
      const agentx = getAgentX();

      if (!body.title) {
        sendError(res, ValidationErrors.MISSING_FIELD("title"));
        return;
      }

      const session = await agentx.sessions.get(sessionId);
      if (!session) {
        sendError(res, NotFoundErrors.SESSION_NOT_FOUND);
        return;
      }

      // Verify ownership
      if (session.userId !== user.id) {
        sendError(res, NotFoundErrors.SESSION_NOT_FOUND);
        return;
      }

      // Update title using session method (async)
      await session.setTitle(body.title);

      logger.info("Updated conversation title", { sessionId, title: body.title });

      res.json({
        id: session.sessionId,
        title: body.title,
      });
    } catch (error) {
      logger.error("Failed to update conversation title", { error, sessionId: req.params.id });
      sendError(res, error as Error);
    }
  });

  return router;
}
