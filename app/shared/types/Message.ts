/**
 * Message record as stored in database
 * Implements AgentX MessageRecord interface
 */
export interface MessageRecord {
  /** Unique message identifier (msg-001, msg-002, ...) */
  id: string;
  /** Session this message belongs to */
  sessionId: string;
  /** Message role */
  role: MessageRole;
  /** Message content (varies by role) */
  content: MessageContent;
  /** Creation timestamp (Unix ms) */
  createdAt: number;
}

/**
 * Message roles
 */
export type MessageRole = "user" | "assistant" | "tool_call" | "tool_result";

/**
 * Message content union type
 */
export type MessageContent =
  | UserMessageContent
  | AssistantMessageContent
  | ToolCallContent
  | ToolResultContent;

/**
 * User message content
 */
export interface UserMessageContent {
  text: string;
  attachments?: Attachment[];
}

/**
 * Assistant message content
 */
export interface AssistantMessageContent {
  text: string;
  thinking?: string;
}

/**
 * Tool call content
 */
export interface ToolCallContent {
  toolName: string;
  arguments: Record<string, unknown>;
}

/**
 * Tool result content
 */
export interface ToolResultContent {
  toolName: string;
  result: unknown;
  success: boolean;
}

/**
 * Attachment types
 */
export interface Attachment {
  type: "image" | "file";
  name: string;
  url?: string;
  data?: string;
}
