/**
 * Custom Node.js Runtime for AgentX App
 *
 * Creates a Runtime that uses our AppRepository (extends SQLiteRepository).
 * Reuses AgentEngine, ClaudeDriver from existing packages.
 */

import type {
  Runtime,
  Container,
  Sandbox,
  RuntimeDriver,
  AgentContext,
  AgentDefinition,
  Repository,
  OS,
  LLMProvider,
  Agent,
  AgentImage,
  Session,
} from "@deepractice-ai/agentx-types";
import { AgentInstance } from "@deepractice-ai/agentx-agent";
import { AgentEngine } from "@deepractice-ai/agentx-engine";
import { createClaudeDriver, type ClaudeDriverConfig } from "@deepractice-ai/agentx-node";
import { createLogger } from "@deepractice-ai/agentx-common";

const logger = createLogger("app/agentx/runtime");

/**
 * Options for creating NodeRuntime
 */
export interface CreateNodeRuntimeOptions {
  /** Custom repository (must extend SQLiteRepository) */
  repository: Repository;
}

/**
 * ClaudeDriver options for session capture
 */
interface ClaudeDriverOptions {
  resumeSessionId?: string;
  onSessionIdCaptured?: (sessionId: string) => Promise<void>;
}

// ============================================================================
// AppContainer - Container implementation using custom repository
// ============================================================================

/**
 * AppContainer - Server-side Container implementation
 *
 * Manages Agent lifecycle with Claude SDK integration.
 * Uses the app's custom repository for persistence.
 */
class AppContainer implements Container {
  readonly id: string;
  private readonly agents = new Map<string, Agent>();
  private readonly runtime: Runtime;
  private readonly engine: AgentEngine;
  private readonly repository: Repository;

  constructor(id: string, runtime: Runtime, engine: AgentEngine, repository: Repository) {
    this.id = id;
    this.runtime = runtime;
    this.engine = engine;
    this.repository = repository;
  }

  async run(image: AgentImage): Promise<Agent> {
    logger.info("Running agent from image", { imageId: image.imageId });

    // Generate agentId
    const agentId = this.generateAgentId();

    // Create context
    const context: AgentContext = {
      agentId,
      createdAt: Date.now(),
    };

    // Create sandbox
    const sandbox = this.runtime.createSandbox(`sandbox-${agentId}`);

    // Create driver config
    const driverConfig: ClaudeDriverConfig = {
      apiKey: process.env.ANTHROPIC_API_KEY,
      baseUrl: process.env.ANTHROPIC_BASE_URL,
      model: process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514",
      systemPrompt: image.definition.systemPrompt,
      // Set working directory to workspace (not the development project)
      cwd: process.env.WORKSPACE_DIR || "/home/yejh0725/Agentx-devlop/workspace",
      // Enable tools with automatic permission approval
      permissionMode: "bypassPermissions",
      // Configure MCP servers (using project dependency)
      mcpServers: {
        promptx: {
          command: "node",
          args: [`${process.cwd()}/node_modules/@promptx/mcp-server/dist/mcp-server.js`],
        },
      },
    };

    // Create driver with session ID capture callback
    const driverOptions: ClaudeDriverOptions = {
      onSessionIdCaptured: async (sdkSessionId: string) => {
        // Persist driverState to Repository
        await this.updateImageDriverState(image.imageId, { sdkSessionId });
        logger.debug("Driver state persisted", {
          imageId: image.imageId,
          sdkSessionId,
        });
      },
    };

    const driver = createClaudeDriver(driverConfig, context, sandbox, driverOptions);

    // Create agent
    const agent = new AgentInstance(image.definition, context, this.engine, driver, sandbox);

    // Register agent
    this.agents.set(agentId, agent);

    logger.info("Agent started from image", {
      agentId,
      imageId: image.imageId,
      definitionName: image.definition.name,
    });

    return agent;
  }

  async resume(session: Session): Promise<Agent> {
    logger.info("Resuming agent from session", {
      sessionId: session.sessionId,
      imageId: session.imageId,
    });

    // Get image from repository
    const imageRecord = await this.repository.findImageById(session.imageId);
    if (!imageRecord) {
      throw new Error(`Image not found: ${session.imageId}`);
    }

    // Get sdkSessionId from persisted driverState
    const sdkSessionId = imageRecord.driverState?.sdkSessionId as string | undefined;

    // Generate agentId
    const agentId = this.generateAgentId();

    // Create context
    const context: AgentContext = {
      agentId,
      createdAt: Date.now(),
    };

    // Create sandbox
    const sandbox = this.runtime.createSandbox(`sandbox-${agentId}`);

    // Create driver config
    const definition = imageRecord.definition as unknown as AgentDefinition;
    const driverConfig: ClaudeDriverConfig = {
      apiKey: process.env.ANTHROPIC_API_KEY,
      baseUrl: process.env.ANTHROPIC_BASE_URL,
      model: process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514",
      systemPrompt: definition.systemPrompt,
      // Set working directory to workspace (not the development project)
      cwd: process.env.WORKSPACE_DIR || "/home/yejh0725/Agentx-devlop/workspace",
      // Enable tools with automatic permission approval
      permissionMode: "bypassPermissions",
      // Configure MCP servers (using project dependency)
      mcpServers: {
        promptx: {
          command: "node",
          args: [`${process.cwd()}/node_modules/@promptx/mcp-server/dist/mcp-server.js`],
        },
      },
    };

    // Create driver with resume session ID and capture callback
    const driverOptions: ClaudeDriverOptions = {
      resumeSessionId: sdkSessionId,
      onSessionIdCaptured: async (newSdkSessionId: string) => {
        // Update driverState (may be new if resume created a fork)
        await this.updateImageDriverState(session.imageId, { sdkSessionId: newSdkSessionId });
        logger.debug("Driver state updated on resume", {
          imageId: session.imageId,
          sdkSessionId: newSdkSessionId,
        });
      },
    };

    const driver = createClaudeDriver(driverConfig, context, sandbox, driverOptions);

    // Create agent
    const agent = new AgentInstance(definition, context, this.engine, driver, sandbox);

    // Register agent
    this.agents.set(agentId, agent);

    logger.info("Agent resumed from session", {
      agentId,
      sessionId: session.sessionId,
      imageId: session.imageId,
      hadDriverState: !!sdkSessionId,
    });

    return agent;
  }

  /**
   * Update driverState for an image in Repository
   */
  private async updateImageDriverState(
    imageId: string,
    driverState: Record<string, unknown>
  ): Promise<void> {
    const imageRecord = await this.repository.findImageById(imageId);
    if (imageRecord) {
      // Merge with existing driverState
      imageRecord.driverState = {
        ...imageRecord.driverState,
        ...driverState,
      };
      await this.repository.saveImage(imageRecord);
    }
  }

  async destroy(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      logger.warn("Agent not found for destroy", { agentId });
      return;
    }

    logger.debug("Destroying agent", { agentId });
    await agent.destroy();
    this.agents.delete(agentId);
    logger.info("Agent destroyed", { agentId });
  }

  get(agentId: string): Agent | undefined {
    return this.agents.get(agentId);
  }

  has(agentId: string): boolean {
    return this.agents.has(agentId);
  }

  list(): Agent[] {
    return Array.from(this.agents.values());
  }

  async destroyAll(): Promise<void> {
    const agentIds = Array.from(this.agents.keys());
    logger.debug("Destroying all agents", { count: agentIds.length });
    await Promise.all(agentIds.map((id) => this.destroy(id)));
    logger.info("All agents destroyed", { count: agentIds.length });
  }

  private generateAgentId(): string {
    return `agent_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// ============================================================================
// NoopSandbox - Placeholder Sandbox (OS resources TBD)
// ============================================================================

class NoopSandbox implements Sandbox {
  readonly name: string;
  readonly os: OS;
  readonly llm: LLMProvider;

  constructor(name: string) {
    this.name = name;
    // Placeholder - real implementation TBD
    this.os = {
      name: "noop",
      fs: null as any,
      process: null as any,
      env: null as any,
      disk: null as any,
    };
    this.llm = {
      name: "noop",
      provide: () => ({}),
    };
  }
}

// ============================================================================
// AppRuntime - Runtime with custom repository
// ============================================================================

/**
 * AppRuntime - Runtime for Node.js with custom repository
 *
 * Uses the provided repository instead of creating its own.
 * This allows the app to extend SQLiteRepository with custom tables.
 */
class AppRuntime implements Runtime {
  readonly name = "app-node";
  readonly container: Container;
  readonly repository: Repository;
  private readonly engine: AgentEngine;

  constructor(repository: Repository) {
    this.repository = repository;

    // Create shared engine
    this.engine = new AgentEngine();

    // Create container with runtime, engine, and repository
    this.container = new AppContainer("app-container", this, this.engine, this.repository);

    logger.info("AppRuntime initialized");
  }

  createSandbox(name: string): Sandbox {
    logger.debug("Creating sandbox", { name });
    return new NoopSandbox(name);
  }

  createDriver(
    definition: AgentDefinition,
    context: AgentContext,
    sandbox: Sandbox
  ): RuntimeDriver {
    logger.debug("Creating driver", { agentId: context.agentId, name: definition.name });

    // Collect RuntimeConfig from environment
    const driverConfig: ClaudeDriverConfig = {
      apiKey: process.env.ANTHROPIC_API_KEY,
      baseUrl: process.env.ANTHROPIC_BASE_URL,
      model: process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514",
      systemPrompt: definition.systemPrompt,
      // Set working directory to workspace (not the development project)
      cwd: process.env.WORKSPACE_DIR || "/home/yejh0725/Agentx-devlop/workspace",
      // Enable tools with automatic permission approval
      permissionMode: "bypassPermissions",
      // Configure MCP servers (using project dependency)
      mcpServers: {
        promptx: {
          command: "node",
          args: [`${process.cwd()}/node_modules/@promptx/mcp-server/dist/mcp-server.js`],
        },
      },
    };

    return createClaudeDriver(driverConfig, context, sandbox);
  }
}

// ============================================================================
// Factory function
// ============================================================================

/**
 * Create a Node.js Runtime with custom repository
 *
 * @param options - Runtime options including custom repository
 * @returns Runtime instance ready for use with createAgentX()
 *
 * @example
 * ```typescript
 * import { createAgentX } from '@deepractice-ai/agentx';
 * import { createNodeRuntime } from './runtime';
 * import { AppRepository } from '../database/AppRepository';
 *
 * const repository = new AppRepository('path/to/db');
 * const runtime = createNodeRuntime({ repository });
 * const agentx = createAgentX(runtime);
 * ```
 */
export function createNodeRuntime(options: CreateNodeRuntimeOptions): Runtime {
  return new AppRuntime(options.repository);
}

export { AppRuntime, AppContainer };
