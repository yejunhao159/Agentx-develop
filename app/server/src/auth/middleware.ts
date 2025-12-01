/**
 * Authentication Middleware
 *
 * Express middleware for protecting routes that require authentication.
 */

import type { Request, Response, NextFunction } from "express";
import type { UserInfo } from "@deepractice-ai/agentx-app-shared";
import { AuthErrors, sendError } from "../utils/errors.js";
import { createLogger } from "@deepractice-ai/agentx-common";

const logger = createLogger("app/auth/middleware");

// Cookie name for session token
export const SESSION_COOKIE_NAME = "agentx_session";

/**
 * Extend Express Request to include user info
 */
declare global {
  namespace Express {
    interface Request {
      user?: UserInfo;
    }
  }
}

/**
 * Auth middleware factory - creates middleware that validates session
 */
export function createAuthMiddleware(validateToken: (token: string) => UserInfo | null) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Get token from cookie or Authorization header
    const token = req.cookies[SESSION_COOKIE_NAME] ?? extractBearerToken(req);

    if (!token) {
      logger.debug("No authentication token provided", { path: req.path });
      sendError(res, AuthErrors.NOT_AUTHENTICATED);
      return;
    }

    const user = validateToken(token);
    if (!user) {
      logger.debug("Invalid or expired token", { path: req.path });
      sendError(res, AuthErrors.SESSION_EXPIRED);
      return;
    }

    // Attach user to request
    req.user = user;
    next();
  };
}

/**
 * Extract bearer token from Authorization header
 */
function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.slice(7);
}

/**
 * Helper to get authenticated user from request (throws if not authenticated)
 */
export function getAuthenticatedUser(req: Request): UserInfo {
  if (!req.user) {
    throw AuthErrors.NOT_AUTHENTICATED;
  }
  return req.user;
}
