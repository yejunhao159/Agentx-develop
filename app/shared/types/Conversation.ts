/**
 * Session/Conversation record as stored in database
 * Implements AgentX SessionRecord interface
 */
export interface SessionRecord {
  /** Unique session identifier (sess-001, sess-002, ...) */
  id: string;
  /** User who owns this session */
  userId: string;
  /** AgentX Image ID used for this session */
  imageId: string;
  /** Session title (auto-generated or user-set) */
  title?: string;
  /** Creation timestamp (Unix ms) */
  createdAt: number;
  /** Last update timestamp (Unix ms) */
  updatedAt: number;
}

/**
 * Conversation summary for list display
 */
export interface ConversationSummary {
  id: string;
  title: string;
  messagePreview?: string;
  updatedAt: number;
  createdAt: number;
}
