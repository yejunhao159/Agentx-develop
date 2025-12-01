/**
 * Authentication Service
 *
 * Handles user authentication with HMAC-signed session tokens.
 * Tokens are stored in HttpOnly cookies for security.
 */

import bcrypt from "bcryptjs";
import crypto from "crypto";
import type { AppRepository } from "../database/AppRepository.js";
import type { User, UserInfo } from "@deepractice-ai/agentx-app-shared";
import { createLogger } from "@deepractice-ai/agentx-common";

const logger = createLogger("app/auth/AuthService");

// Session token configuration
const TOKEN_VERSION = "v1";
const TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

// Secret key for HMAC (should be from environment in production)
const getSecretKey = (): string => {
  const key = process.env.SESSION_SECRET ?? "dev-secret-key-change-in-production";
  if (key === "dev-secret-key-change-in-production" && process.env.NODE_ENV === "production") {
    logger.warn("Using default session secret in production! Set SESSION_SECRET env var.");
  }
  return key;
};

/**
 * Session token payload
 */
interface TokenPayload {
  version: string;
  userId: string;
  expiresAt: number;
}

/**
 * Parse and validate session token
 */
function parseToken(token: string): TokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [payloadBase64, signature] = parts;

    // Verify signature
    const expectedSignature = crypto
      .createHmac("sha256", getSecretKey())
      .update(payloadBase64)
      .digest("base64url");

    if (signature !== expectedSignature) {
      logger.debug("Token signature mismatch");
      return null;
    }

    // Decode payload
    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64url").toString("utf8")
    ) as TokenPayload;

    // Check version
    if (payload.version !== TOKEN_VERSION) {
      logger.debug("Token version mismatch", { expected: TOKEN_VERSION, got: payload.version });
      return null;
    }

    // Check expiry
    if (payload.expiresAt < Date.now()) {
      logger.debug("Token expired", { expiresAt: payload.expiresAt });
      return null;
    }

    return payload;
  } catch (error) {
    logger.debug("Token parse error", { error });
    return null;
  }
}

/**
 * Create session token
 */
function createToken(userId: string): string {
  const payload: TokenPayload = {
    version: TOKEN_VERSION,
    userId,
    expiresAt: Date.now() + TOKEN_EXPIRY_MS,
  };

  const payloadBase64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSecretKey())
    .update(payloadBase64)
    .digest("base64url");

  return `${payloadBase64}.${signature}`;
}

/**
 * Authentication Service
 */
export class AuthService {
  constructor(private readonly repository: AppRepository) {}

  /**
   * Authenticate user with username and password
   * Returns session token on success, null on failure
   */
  async login(
    username: string,
    password: string
  ): Promise<{ token: string; user: UserInfo } | null> {
    logger.debug("Login attempt", { username });

    const user = this.repository.findUserByUsername(username);
    if (!user) {
      logger.debug("User not found", { username });
      return null;
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      logger.debug("Invalid password", { username });
      return null;
    }

    // Update last login
    this.repository.updateUserLastLogin(user.id, Date.now());

    // Create token
    const token = createToken(user.id);

    logger.info("User logged in", { userId: user.id, username });

    return {
      token,
      user: this.toUserInfo(user),
    };
  }

  /**
   * Validate session token and return user info
   */
  validateToken(token: string): UserInfo | null {
    const payload = parseToken(token);
    if (!payload) {
      return null;
    }

    const user = this.repository.findUserById(payload.userId);
    if (!user) {
      logger.debug("User not found for valid token", { userId: payload.userId });
      return null;
    }

    return this.toUserInfo(user);
  }

  /**
   * Get user info by ID
   */
  getUserById(userId: string): UserInfo | null {
    const user = this.repository.findUserById(userId);
    return user ? this.toUserInfo(user) : null;
  }

  /**
   * Convert User to UserInfo (strips sensitive data)
   */
  private toUserInfo(user: User): UserInfo {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
    };
  }
}

export { TOKEN_EXPIRY_MS };
