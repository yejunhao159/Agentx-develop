/**
 * AppRepository - Extends AgentX SQLiteRepository with application-specific tables
 *
 * We REUSE the existing SQLiteRepository from @deepractice-ai/agentx-node for:
 * - Images (agent definitions)
 * - Sessions (conversations)
 * - Messages (chat messages)
 * - Definitions (in-memory)
 *
 * We ONLY ADD application-specific tables:
 * - Users (authentication)
 * - MCP Tool Configs (per-user MCP configuration)
 */

import { SQLiteRepository } from "@deepractice-ai/agentx-node";
import Database from "better-sqlite3";
import type { User, MCPToolConfig } from "@deepractice-ai/agentx-app-shared";

/**
 * Application Repository that extends AgentX SQLiteRepository
 */
export class AppRepository extends SQLiteRepository {
  private appDb: Database.Database;

  constructor(dbPath: string) {
    // Initialize AgentX repository (handles images, sessions, messages)
    super(dbPath);

    // Create a new connection for app-specific operations
    // This is needed because SQLiteRepository doesn't expose its db instance
    this.appDb = new Database(dbPath);
    this.appDb.pragma("foreign_keys = ON");

    // Initialize app-specific tables
    this.initAppSchema();
  }

  private initAppSchema(): void {
    this.appDb.exec(`
      -- Users table: Application users with bcrypt password hashing
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT,
        created_at INTEGER NOT NULL,
        last_login_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

      -- MCP tool configurations per user
      CREATE TABLE IF NOT EXISTS mcp_tool_configs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        transport_type TEXT NOT NULL CHECK (transport_type IN ('stdio', 'sse', 'http')),
        config TEXT NOT NULL,
        enabled INTEGER DEFAULT 1 CHECK (enabled IN (0, 1)),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_mcp_configs_user_id ON mcp_tool_configs(user_id);
      CREATE INDEX IF NOT EXISTS idx_mcp_configs_enabled ON mcp_tool_configs(user_id, enabled);
    `);
  }

  // ==================== User Operations ====================

  findUserByUsername(username: string): User | undefined {
    const stmt = this.appDb.prepare("SELECT * FROM users WHERE username = ?");
    const row = stmt.get(username) as UserRow | undefined;
    if (!row) return undefined;
    return this.toUser(row);
  }

  findUserById(id: string): User | undefined {
    const stmt = this.appDb.prepare("SELECT * FROM users WHERE id = ?");
    const row = stmt.get(id) as UserRow | undefined;
    if (!row) return undefined;
    return this.toUser(row);
  }

  saveUser(user: User): void {
    const stmt = this.appDb.prepare(`
      INSERT OR REPLACE INTO users (id, username, password_hash, display_name, created_at, last_login_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      user.id,
      user.username,
      user.passwordHash,
      user.displayName ?? null,
      user.createdAt,
      user.lastLoginAt ?? null
    );
  }

  updateUserLastLogin(userId: string, timestamp: number): void {
    const stmt = this.appDb.prepare("UPDATE users SET last_login_at = ? WHERE id = ?");
    stmt.run(timestamp, userId);
  }

  userExists(username: string): boolean {
    const stmt = this.appDb.prepare("SELECT 1 FROM users WHERE username = ? LIMIT 1");
    return stmt.get(username) !== undefined;
  }

  // ==================== MCP Config Operations ====================

  saveMCPConfig(config: MCPToolConfig): void {
    const stmt = this.appDb.prepare(`
      INSERT OR REPLACE INTO mcp_tool_configs
      (id, user_id, name, description, transport_type, config, enabled, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      config.id,
      config.userId,
      config.name,
      config.description ?? null,
      config.transportType,
      JSON.stringify(config.config),
      config.enabled ? 1 : 0,
      config.createdAt,
      config.updatedAt
    );
  }

  findMCPConfigsByUserId(userId: string, enabledOnly = false): MCPToolConfig[] {
    const sql = enabledOnly
      ? "SELECT * FROM mcp_tool_configs WHERE user_id = ? AND enabled = 1 ORDER BY created_at DESC"
      : "SELECT * FROM mcp_tool_configs WHERE user_id = ? ORDER BY created_at DESC";

    const stmt = this.appDb.prepare(sql);
    const rows = stmt.all(userId) as MCPConfigRow[];

    return rows.map((row) => this.toMCPConfig(row));
  }

  findMCPConfigById(id: string): MCPToolConfig | undefined {
    const stmt = this.appDb.prepare("SELECT * FROM mcp_tool_configs WHERE id = ?");
    const row = stmt.get(id) as MCPConfigRow | undefined;
    if (!row) return undefined;
    return this.toMCPConfig(row);
  }

  deleteMCPConfig(id: string): void {
    const stmt = this.appDb.prepare("DELETE FROM mcp_tool_configs WHERE id = ?");
    stmt.run(id);
  }

  toggleMCPConfig(id: string): boolean {
    const stmt = this.appDb.prepare(`
      UPDATE mcp_tool_configs
      SET enabled = CASE WHEN enabled = 1 THEN 0 ELSE 1 END,
          updated_at = ?
      WHERE id = ?
    `);
    const result = stmt.run(Date.now(), id);
    return result.changes > 0;
  }

  updateMCPConfig(
    id: string,
    updates: Partial<Omit<MCPToolConfig, "id" | "userId" | "createdAt">>
  ): boolean {
    const existing = this.findMCPConfigById(id);
    if (!existing) return false;

    const updated: MCPToolConfig = {
      ...existing,
      ...updates,
      config: updates.config ?? existing.config,
      updatedAt: Date.now(),
    };

    this.saveMCPConfig(updated);
    return true;
  }

  // ==================== Helper Methods ====================

  private toUser(row: UserRow): User {
    return {
      id: row.id,
      username: row.username,
      passwordHash: row.password_hash,
      displayName: row.display_name ?? undefined,
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at ?? undefined,
    };
  }

  private toMCPConfig(row: MCPConfigRow): MCPToolConfig {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description ?? undefined,
      transportType: row.transport_type as MCPToolConfig["transportType"],
      config: JSON.parse(row.config),
      enabled: row.enabled === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * Close both database connections
   */
  override close(): void {
    super.close();
    this.appDb.close();
  }
}

// ==================== Row Types ====================

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  display_name: string | null;
  created_at: number;
  last_login_at: number | null;
}

interface MCPConfigRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  transport_type: string;
  config: string;
  enabled: number;
  created_at: number;
  updated_at: number;
}
