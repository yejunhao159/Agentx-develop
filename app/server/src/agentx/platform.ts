/**
 * AgentX Platform Initialization
 *
 * Creates and configures the AgentX platform instance using:
 * - createAgentX from @deepractice-ai/agentx
 * - createNodeRuntime from local runtime factory
 * - AppRepository for persistence (extends SQLiteRepository)
 */

import { createAgentX, defineAgent } from "@deepractice-ai/agentx";
import type { AgentX } from "@deepractice-ai/agentx";
import type { AppRepository } from "../database/AppRepository.js";
import { createNodeRuntime } from "./runtime.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("app/agentx/platform");

let agentx: AgentX | null = null;

/**
 * Default Claude Agent definition
 */
export const DefaultClaudeAgent = defineAgent({
  name: "DefaultClaudeAgent",
  description: "Default Claude AI Assistant",
  systemPrompt: `You are a helpful AI assistant. You respond in a clear, concise, and helpful manner.

When users ask questions:
- Provide accurate and helpful information
- Use markdown formatting when appropriate
- Be friendly and professional

You have access to tools that the user has configured. Use them when appropriate.`,
});

/**
 * Initialize the AgentX platform
 */
export async function initializeAgentX(repository: AppRepository): Promise<AgentX> {
  if (agentx) {
    logger.warn("AgentX already initialized, returning existing instance");
    return agentx;
  }

  logger.info("Initializing AgentX platform");

  // Create Node.js runtime with our custom repository
  const runtime = createNodeRuntime({ repository });

  // Create AgentX platform
  agentx = createAgentX(runtime);

  // Register default agent definition
  agentx.definitions.register(DefaultClaudeAgent);

  logger.info("AgentX platform initialized", {
    definitionCount: (await agentx.definitions.list()).length,
  });

  return agentx;
}

/**
 * Get the AgentX platform instance
 */
export function getAgentX(): AgentX {
  if (!agentx) {
    throw new Error("AgentX not initialized. Call initializeAgentX() first.");
  }
  return agentx;
}

/**
 * Shutdown the AgentX platform
 */
export async function shutdownAgentX(): Promise<void> {
  if (agentx) {
    logger.info("Shutting down AgentX platform");
    // Destroy all running agents
    const agents = await agentx.agents.list();
    for (const agent of agents) {
      await agentx.agents.destroy(agent.agentId);
    }
    agentx = null;
    logger.info("AgentX platform shutdown complete");
  }
}
