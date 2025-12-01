/**
 * AgentX Platform Integration
 *
 * Provides AgentX platform access for the application.
 */

export { initializeAgentX, getAgentX, shutdownAgentX, DefaultClaudeAgent } from "./platform.js";
export { createNodeRuntime, AppRuntime, AppContainer } from "./runtime.js";
export { agentManager } from "./AgentManager.js";
