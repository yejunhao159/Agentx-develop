/**
 * AgentManager - Manages Agent instances per session
 *
 * Each session (conversation) has ONE agent instance.
 * Agent handles message processing and emits events via SSE.
 */

import type { Agent, AgentOutput } from "@deepractice-ai/agentx-types";
import { createLogger } from "@deepractice-ai/agentx-common";
import { getAgentX } from "./platform.js";

const logger = createLogger("app/agentx/AgentManager");

/**
 * SSE Client subscription
 */
interface SSEClient {
  id: string;
  send: (event: string, data: unknown) => void;
}

/**
 * Session-to-Agent mapping
 */
interface SessionAgent {
  agent: Agent;
  sseClients: Map<string, SSEClient>;
  unsubscribe: () => void;
}

/**
 * AgentManager singleton
 */
class AgentManager {
  /**
   * Map of sessionId -> SessionAgent
   */
  private sessions = new Map<string, SessionAgent>();

  /**
   * Get or create an Agent for a session
   */
  async getOrCreateAgent(sessionId: string): Promise<Agent> {
    const existing = this.sessions.get(sessionId);
    if (existing) {
      logger.debug("Using existing agent for session", { sessionId });
      return existing.agent;
    }

    logger.info("Creating new agent for session", { sessionId });

    const agentx = getAgentX();

    // Get the session to find its imageId
    const session = await agentx.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Get the image and run an agent
    const image = await agentx.images.get(session.imageId);
    if (!image) {
      throw new Error(`Image not found: ${session.imageId}`);
    }

    // Run an agent from the image (Docker-style: images.run(), not agents.run())
    const agent = await agentx.images.run(image.imageId);

    // Set up event forwarding to SSE clients
    const unsubscribe = this.setupEventForwarding(sessionId, agent);

    this.sessions.set(sessionId, {
      agent,
      sseClients: new Map(),
      unsubscribe,
    });

    logger.info("Agent created for session", {
      sessionId,
      agentId: agent.agentId,
    });

    return agent;
  }

  /**
   * Set up event forwarding from agent to SSE clients
   */
  private setupEventForwarding(sessionId: string, agent: Agent): () => void {
    // Subscribe to ALL agent events and forward to SSE clients
    return agent.on((event: AgentOutput) => {
      const sessionAgent = this.sessions.get(sessionId);
      if (!sessionAgent) return;

      // Forward event to all connected SSE clients
      for (const client of sessionAgent.sseClients.values()) {
        try {
          client.send(event.type, event);
        } catch (error) {
          logger.warn("Failed to send SSE event", {
            sessionId,
            clientId: client.id,
            eventType: event.type,
            error,
          });
        }
      }
    });
  }

  /**
   * Register an SSE client for a session
   */
  registerSSEClient(sessionId: string, client: SSEClient): () => void {
    const sessionAgent = this.sessions.get(sessionId);
    if (!sessionAgent) {
      logger.warn("Cannot register SSE client - no agent for session", { sessionId });
      throw new Error(`No agent for session: ${sessionId}`);
    }

    sessionAgent.sseClients.set(client.id, client);
    logger.debug("SSE client registered", { sessionId, clientId: client.id });

    // Return unregister function
    return () => {
      sessionAgent.sseClients.delete(client.id);
      logger.debug("SSE client unregistered", { sessionId, clientId: client.id });
    };
  }

  /**
   * Send a message to the session's agent
   */
  async sendMessage(sessionId: string, content: string): Promise<void> {
    const agent = await this.getOrCreateAgent(sessionId);

    logger.debug("Sending message to agent", {
      sessionId,
      agentId: agent.agentId,
      contentLength: content.length,
    });

    // Send message - events will be forwarded via SSE
    await agent.receive(content);
  }

  /**
   * Interrupt the session's agent
   */
  interrupt(sessionId: string): void {
    const sessionAgent = this.sessions.get(sessionId);
    if (!sessionAgent) {
      logger.warn("Cannot interrupt - no agent for session", { sessionId });
      return;
    }

    sessionAgent.agent.interrupt();
    logger.debug("Agent interrupted", { sessionId });
  }

  /**
   * Destroy the session's agent
   */
  async destroyAgent(sessionId: string): Promise<void> {
    const sessionAgent = this.sessions.get(sessionId);
    if (!sessionAgent) {
      return;
    }

    // Unsubscribe from events
    sessionAgent.unsubscribe();

    // Destroy the agent
    await sessionAgent.agent.destroy();

    // Remove from map
    this.sessions.delete(sessionId);

    logger.info("Agent destroyed for session", { sessionId });
  }

  /**
   * Get agent status for a session
   */
  getAgentStatus(sessionId: string): { exists: boolean; state?: string; clientCount?: number } {
    const sessionAgent = this.sessions.get(sessionId);
    if (!sessionAgent) {
      return { exists: false };
    }

    return {
      exists: true,
      state: sessionAgent.agent.state,
      clientCount: sessionAgent.sseClients.size,
    };
  }
}

// Singleton instance
export const agentManager = new AgentManager();
