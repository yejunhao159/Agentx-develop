import type { Response } from "express";
import type { ErrorResponse } from "@deepractice-ai/agentx-app-shared";

/**
 * Application error categories
 */
export type ErrorCategory = "auth" | "validation" | "not_found" | "forbidden" | "server";

/**
 * Application error class
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 500,
    public readonly category: ErrorCategory = "server",
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * Authentication errors
 */
export const AuthErrors = {
  INVALID_CREDENTIALS: new AppError(
    "AUTH_INVALID_CREDENTIALS",
    "Invalid username or password",
    401,
    "auth"
  ),
  SESSION_EXPIRED: new AppError(
    "AUTH_SESSION_EXPIRED",
    "Session has expired. Please log in again.",
    401,
    "auth"
  ),
  NOT_AUTHENTICATED: new AppError("AUTH_NOT_AUTHENTICATED", "Authentication required", 401, "auth"),
  FORBIDDEN: new AppError(
    "AUTH_FORBIDDEN",
    "You do not have permission to access this resource",
    403,
    "forbidden"
  ),
};

/**
 * Validation errors
 */
export const ValidationErrors = {
  MISSING_FIELD: (field: string) =>
    new AppError(
      "VALIDATION_MISSING_FIELD",
      `Missing required field: ${field}`,
      400,
      "validation",
      { field }
    ),
  INVALID_FORMAT: (field: string, expected: string) =>
    new AppError(
      "VALIDATION_INVALID_FORMAT",
      `Invalid format for ${field}. Expected: ${expected}`,
      400,
      "validation",
      { field, expected }
    ),
};

/**
 * Not found errors
 */
export const NotFoundErrors = {
  USER_NOT_FOUND: new AppError("USER_NOT_FOUND", "User not found", 404, "not_found"),
  SESSION_NOT_FOUND: new AppError("SESSION_NOT_FOUND", "Conversation not found", 404, "not_found"),
  MCP_CONFIG_NOT_FOUND: new AppError(
    "MCP_CONFIG_NOT_FOUND",
    "MCP configuration not found",
    404,
    "not_found"
  ),
};

/**
 * Send error response
 */
export function sendError(res: Response, error: AppError | Error): void {
  if (error instanceof AppError) {
    const response: ErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    };
    res.status(error.statusCode).json(response);
  } else {
    // Unexpected error - don't leak details
    const response: ErrorResponse = {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
      },
    };
    res.status(500).json(response);
  }
}

/**
 * Express error handler middleware
 */
export function errorHandler(err: Error, _req: unknown, res: Response, _next: unknown): void {
  sendError(res, err);
}
