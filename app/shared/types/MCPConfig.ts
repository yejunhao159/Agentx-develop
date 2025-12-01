/**
 * MCP Tool Configuration
 */
export interface MCPToolConfig {
  /** Unique config identifier (mcp-001, mcp-002, ...) */
  id: string;
  /** User who owns this config */
  userId: string;
  /** Tool display name */
  name: string;
  /** Tool description */
  description?: string;
  /** Transport type */
  transportType: MCPTransportType;
  /** Transport-specific configuration */
  config: MCPTransportConfig;
  /** Whether the tool is enabled */
  enabled: boolean;
  /** Creation timestamp (Unix ms) */
  createdAt: number;
  /** Last update timestamp (Unix ms) */
  updatedAt: number;
}

/**
 * Supported MCP transport types
 */
export type MCPTransportType = "stdio" | "sse" | "http";

/**
 * Transport configuration union type
 */
export type MCPTransportConfig = StdioConfig | SSEConfig | HttpConfig;

/**
 * stdio transport configuration (local process)
 */
export interface StdioConfig {
  /** Command to execute */
  command: string;
  /** Command arguments */
  args?: string[];
  /** Environment variables */
  env?: Record<string, string>;
}

/**
 * SSE transport configuration (Server-Sent Events)
 */
export interface SSEConfig {
  /** SSE endpoint URL */
  url: string;
  /** HTTP headers */
  headers?: Record<string, string>;
}

/**
 * HTTP transport configuration
 */
export interface HttpConfig {
  /** HTTP endpoint URL */
  url: string;
  /** HTTP method */
  method: string;
  /** HTTP headers */
  headers?: Record<string, string>;
}

/**
 * MCP config for creating/updating (without id and timestamps)
 */
export interface MCPToolConfigInput {
  name: string;
  description?: string;
  transportType: MCPTransportType;
  config: MCPTransportConfig;
  enabled?: boolean;
}
