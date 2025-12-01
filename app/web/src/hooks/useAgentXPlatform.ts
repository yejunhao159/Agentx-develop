import { useMemo } from "react";
import { createAgentX } from "@deepractice-ai/agentx";
import { createSSERuntime } from "@deepractice-ai/agentx/client";
import type { AgentX, AgentDefinition } from "@deepractice-ai/agentx-types";

/**
 * Hook to initialize AgentX platform with SSE runtime
 *
 * Connects to server's /agentx endpoint for remote Agent execution.
 * Uses SSE (Server-Sent Events) for streaming Agent outputs.
 *
 * Architecture:
 * - Browser creates AgentX platform with SSE runtime
 * - Server runs actual Agents with Claude Driver
 * - SSE streams events back to browser
 * - Browser's AgentEngine reassembles Message/State/Turn events
 *
 * @returns AgentX platform instance, agent definitions, loading/error states
 */
export function useAgentXPlatform() {
  // Create AgentX platform with SSE runtime
  const agentx = useMemo<AgentX | null>(() => {
    try {
      // Determine server URL from environment or use current origin
      const apiBase = import.meta.env.VITE_API_BASE;
      const serverUrl = apiBase
        ? apiBase.replace(/\/api$/, "") // Remove /api suffix if present
        : window.location.origin;

      // Create SSE runtime connecting to server's /agentx endpoint
      const runtime = createSSERuntime({
        serverUrl: `${serverUrl}/agentx`,
      });

      // Create AgentX platform with SSE runtime
      const platform = createAgentX(runtime);
      return platform;
    } catch (error) {
      console.error("Failed to create AgentX platform:", error);
      return null;
    }
  }, []);

  // Provide default Claude agent definition
  // NOTE: This matches DefaultClaudeAgent registered on server
  const definitions = useMemo<AgentDefinition[]>(() => {
    return [
      {
        name: "DefaultClaudeAgent",
        description: "Default Claude AI Assistant",
        systemPrompt: "You are a helpful AI assistant.",
        tools: [], // Tools will be provided by server runtime
      },
    ];
  }, []);

  return {
    agentx,
    definitions,
    isLoading: false,
    error: agentx ? null : "Failed to initialize AgentX platform",
  };
}
