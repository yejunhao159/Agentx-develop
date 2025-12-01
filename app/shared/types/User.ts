/**
 * User entity representing an application user account
 */
export interface User {
  /** Unique user identifier (usr-001, usr-002, ...) */
  id: string;
  /** Username for login */
  username: string;
  /** bcrypt password hash (never exposed to client) */
  passwordHash: string;
  /** Display name shown in UI */
  displayName?: string;
  /** Creation timestamp (Unix ms) */
  createdAt: number;
  /** Last login timestamp (Unix ms) */
  lastLoginAt?: number;
}

/**
 * User data safe for client-side use (no password hash)
 */
export interface UserInfo {
  id: string;
  username: string;
  displayName?: string;
}
