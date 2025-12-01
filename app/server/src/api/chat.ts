/**
 * Chat API Routes
 *
 * Handles message sending and SSE event streaming.
 * Uses AgentManager to manage per-session agents.
 */

import { Router } from "express";
import type { Request, Response } from "express";
import { createLogger } from "@deepractice-ai/agentx-common";
import { agentManager } from "../agentx/AgentManager.js";
import { AppError, sendError } from "../utils/errors.js";
import { createAuthMiddleware } from "../auth/index.js";
import { AuthService } from "../auth/AuthService.js";
import type { AppRepository } from "../database/AppRepository.js";

const logger = createLogger("app/api/chat");

/**
 * Create chat routes with auth
 */
export function createChatRoutes(repository: AppRepository): Router {
  const router = Router();
  const authService = new AuthService(repository);
  const authMiddleware = createAuthMiddleware((token) => authService.validateToken(token));

  // All chat routes require authentication
  router.use(authMiddleware);

  /**
   * POST /conversations/:id/messages
   * Send a message to the conversation's agent
   */
  router.post("/:id/messages", async (req: Request, res: Response) => {
    const sessionId = req.params.id;
    const userId = req.user!.id;
    const { content } = req.body;

    if (!content || typeof content !== "string") {
      sendError(res, new AppError("INVALID_REQUEST", "Message content is required", 400));
      return;
    }

    logger.info("Sending message", {
      sessionId,
      userId,
      contentLength: content.length,
    });

    try {
      // Send message to agent (events will be forwarded via SSE)
      await agentManager.sendMessage(sessionId, content);

      res.json({ success: true });
    } catch (error) {
      logger.error("Failed to send message", { sessionId, userId, error });

      if (error instanceof Error) {
        sendError(res, new AppError("MESSAGE_FAILED", error.message, 500));
      } else {
        sendError(res, new AppError("MESSAGE_FAILED", "Failed to send message", 500));
      }
    }
  });

  /**
   * GET /conversations/:id/stream
   * SSE endpoint for receiving agent events
   */
  router.get("/:id/stream", async (req: Request, res: Response) => {
    const sessionId = req.params.id;
    const userId = req.user!.id;

    logger.info("SSE connection requested", { sessionId, userId });

    // Set up SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // Disable nginx buffering
    res.flushHeaders();

    // Generate client ID
    const clientId = `client_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Ensure agent exists for this session
    try {
      await agentManager.getOrCreateAgent(sessionId);
    } catch (error) {
      logger.error("Failed to create agent for SSE", { sessionId, userId, error });
      res.write(
        `event: error\ndata: ${JSON.stringify({ message: "Failed to initialize agent" })}\n\n`
      );
      res.end();
      return;
    }

    // Create SSE client
    const sseClient = {
      id: clientId,
      send: (event: string, data: unknown) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      },
    };

    // Register client
    let unregister: () => void;
    try {
      unregister = agentManager.registerSSEClient(sessionId, sseClient);
    } catch (error) {
      logger.error("Failed to register SSE client", { sessionId, userId, error });
      res.write(
        `event: error\ndata: ${JSON.stringify({ message: "Failed to register client" })}\n\n`
      );
      res.end();
      return;
    }

    // Send connected event
    res.write(`event: connected\ndata: ${JSON.stringify({ clientId, sessionId })}\n\n`);

    logger.info("SSE client connected", { sessionId, userId, clientId });

    // Handle client disconnect
    req.on("close", () => {
      logger.info("SSE client disconnected", { sessionId, userId, clientId });
      unregister();
    });

    // Keep connection alive with periodic heartbeat
    const heartbeat = setInterval(() => {
      res.write(`:heartbeat\n\n`);
    }, 30000);

    req.on("close", () => {
      clearInterval(heartbeat);
    });
  });

  /**
   * POST /conversations/:id/interrupt
   * Interrupt the agent's current response
   */
  router.post("/:id/interrupt", (req: Request, res: Response) => {
    const sessionId = req.params.id;
    const userId = req.user!.id;

    logger.info("Interrupt requested", { sessionId, userId });

    agentManager.interrupt(sessionId);

    res.json({ success: true });
  });

  /**
   * GET /conversations/:id/status
   * Get agent status for a conversation
   */
  router.get("/:id/status", (req: Request, res: Response) => {
    const sessionId = req.params.id;

    const status = agentManager.getAgentStatus(sessionId);

    res.json(status);
  });

  return router;
}
