import type { UserInfo } from "./User.js";
import type { ConversationSummary } from "./Conversation.js";
import type { MCPToolConfig, MCPToolConfigInput } from "./MCPConfig.js";

// ==================== Authentication API ====================

/**
 * POST /api/auth/login request
 */
export interface LoginRequest {
  username: string;
  password: string;
}

/**
 * POST /api/auth/login response
 */
export interface LoginResponse {
  user: UserInfo;
}

/**
 * GET /api/auth/me response
 */
export interface MeResponse {
  user: UserInfo;
}

// ==================== Conversation API ====================

/**
 * GET /api/conversations response
 */
export interface ConversationsListResponse {
  conversations: ConversationSummary[];
}

/**
 * PUT /api/conversations/:id/title request
 */
export interface UpdateTitleRequest {
  title: string;
}

// ==================== MCP Config API ====================

/**
 * GET /api/mcp/configs response
 */
export interface MCPConfigsListResponse {
  configs: MCPToolConfig[];
}

/**
 * POST /api/mcp/configs request
 */
export interface CreateMCPConfigRequest extends MCPToolConfigInput {}

/**
 * PUT /api/mcp/configs/:id request
 */
export interface UpdateMCPConfigRequest extends Partial<MCPToolConfigInput> {}

/**
 * GET /api/mcp/configs/:id response
 */
export interface MCPConfigResponse {
  config: MCPToolConfig;
}

// ==================== Common API Types ====================

/**
 * Standard error response
 */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

/**
 * AgentX Image record
 */
export interface ImageRecord {
  id: string;
  name: string;
  definition: unknown;
  createdAt: number;
}
