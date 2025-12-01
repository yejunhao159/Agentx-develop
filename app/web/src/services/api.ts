/**
 * API Service - HTTP client for backend API
 */

import type {
  LoginRequest,
  LoginResponse,
  MeResponse,
  ConversationsListResponse,
  ConversationSummary,
  MCPConfigsListResponse,
  CreateMCPConfigRequest,
  MCPConfigResponse,
  ErrorResponse,
} from "@deepractice-ai/agentx-app-shared";

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = (await response.json()) as ErrorResponse;
    throw new ApiError(error.error.code, error.error.message, response.status);
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// Auth API
export const authApi = {
  login: (data: LoginRequest) =>
    request<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  logout: () =>
    request<void>("/auth/logout", {
      method: "POST",
    }),

  me: () => request<MeResponse>("/auth/me"),
};

// Conversations API
export const conversationsApi = {
  list: () => request<ConversationsListResponse>("/conversations"),

  create: () =>
    request<ConversationSummary>("/conversations", {
      method: "POST",
    }),

  get: (id: string) =>
    request<ConversationSummary & { messages: unknown[] }>(`/conversations/${id}`),

  delete: (id: string) =>
    request<void>(`/conversations/${id}`, {
      method: "DELETE",
    }),

  updateTitle: (id: string, title: string) =>
    request<{ id: string; title: string }>(`/conversations/${id}/title`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
};

// MCP Configs API
export const mcpConfigsApi = {
  list: () => request<MCPConfigsListResponse>("/mcp-configs"),

  create: (data: CreateMCPConfigRequest) =>
    request<MCPConfigResponse>("/mcp-configs", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  get: (id: string) => request<MCPConfigResponse>(`/mcp-configs/${id}`),

  update: (id: string, data: Partial<CreateMCPConfigRequest>) =>
    request<MCPConfigResponse>(`/mcp-configs/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    request<void>(`/mcp-configs/${id}`, {
      method: "DELETE",
    }),

  toggle: (id: string) =>
    request<MCPConfigResponse>(`/mcp-configs/${id}/toggle`, {
      method: "POST",
    }),
};

export { ApiError };
