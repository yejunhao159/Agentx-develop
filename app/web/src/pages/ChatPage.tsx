import { Workspace } from "@deepractice-ai/agentx-ui";
import { useAuthStore } from "../stores/authStore";
import { useAgentXPlatform } from "../hooks/useAgentXPlatform";

/**
 * Chat Page - AgentX Workspace Integration
 *
 * Uses agentx-ui's Workspace component for complete chat functionality:
 * - Session management (create, switch, delete)
 * - Agent interaction (streaming, tool calls, interruption)
 * - Message history display
 *
 * Architecture:
 * - Uses agentx-ui Workspace (NOT custom useChat hook)
 * - Connects to server via SSE (agentx client runtime)
 * - 100% framework component reuse
 *
 * Replaced Components:
 * - ❌ OLD: Custom useChat hook → ✅ NEW: Workspace (uses useAgent hook internally)
 * - ❌ OLD: Custom MessageBubble → ✅ NEW: UserMessage, AssistantMessage, etc.
 * - ❌ OLD: Custom sidebar → ✅ NEW: SessionPane component
 * - ❌ OLD: Custom input → ✅ NEW: InputPane component
 */
export default function ChatPage() {
  const user = useAuthStore((state) => state.user);

  // Get AgentX platform instance (in-memory for MVP, SSE for production)
  const { agentx, definitions, isLoading, error } = useAgentXPlatform();

  // Show loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600">正在连接到 AgentX 平台...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error || !agentx) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="text-red-600 text-6xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">无法连接到 AgentX 平台</h2>
          <p className="text-gray-600 mb-4">{error || "平台初始化失败,请检查服务器连接"}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  // Render Workspace component
  // NOTE: Workspace doesn't support initialSessionId - it manages sessions internally
  return (
    <div className="h-screen w-screen overflow-hidden">
      <Workspace agentx={agentx} userId={user?.id || "anonymous"} definitions={definitions} />
    </div>
  );
}
