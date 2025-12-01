/**
 * Authentication API Routes
 *
 * POST /api/auth/login - Login with username/password
 * POST /api/auth/logout - Logout (clear session)
 * GET  /api/auth/me - Get current user info
 */

import { Router } from "express";
import type { Request, Response } from "express";
import type { LoginRequest, LoginResponse, MeResponse } from "@deepractice-ai/agentx-app-shared";
import {
  AuthService,
  TOKEN_EXPIRY_MS,
  SESSION_COOKIE_NAME,
  createAuthMiddleware,
  getAuthenticatedUser,
} from "../auth/index.js";
import { ValidationErrors, sendError } from "../utils/errors.js";
import { createLogger } from "@deepractice-ai/agentx-common";
import type { AppRepository } from "../database/AppRepository.js";

const logger = createLogger("app/api/auth");

/**
 * Create authentication routes
 */
export function createAuthRoutes(repository: AppRepository): Router {
  const router = Router();
  const authService = new AuthService(repository);
  const authMiddleware = createAuthMiddleware((token) => authService.validateToken(token));

  /**
   * POST /api/auth/login
   * Login with username and password
   */
  router.post("/login", async (req: Request, res: Response) => {
    try {
      const body = req.body as LoginRequest;

      // Validate required fields
      if (!body.username) {
        sendError(res, ValidationErrors.MISSING_FIELD("username"));
        return;
      }
      if (!body.password) {
        sendError(res, ValidationErrors.MISSING_FIELD("password"));
        return;
      }

      const result = await authService.login(body.username, body.password);
      if (!result) {
        res.status(401).json({
          error: {
            code: "AUTH_INVALID_CREDENTIALS",
            message: "Invalid username or password",
          },
        });
        return;
      }

      // Set HttpOnly cookie
      res.cookie(SESSION_COOKIE_NAME, result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: TOKEN_EXPIRY_MS,
        path: "/",
      });

      const response: LoginResponse = {
        user: result.user,
      };

      logger.info("User logged in via API", { userId: result.user.id });
      res.json(response);
    } catch (error) {
      logger.error("Login error", { error });
      sendError(res, error as Error);
    }
  });

  /**
   * POST /api/auth/logout
   * Logout and clear session
   */
  router.post("/logout", (_req: Request, res: Response) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    res.json({ success: true });
  });

  /**
   * GET /api/auth/me
   * Get current authenticated user
   */
  router.get("/me", authMiddleware, (req: Request, res: Response) => {
    try {
      const user = getAuthenticatedUser(req);
      const response: MeResponse = { user };
      res.json(response);
    } catch (error) {
      sendError(res, error as Error);
    }
  });

  return router;
}
