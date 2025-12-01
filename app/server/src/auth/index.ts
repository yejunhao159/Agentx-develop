/**
 * Authentication module exports
 */

export { AuthService, TOKEN_EXPIRY_MS } from "./AuthService.js";
export { createAuthMiddleware, getAuthenticatedUser, SESSION_COOKIE_NAME } from "./middleware.js";
