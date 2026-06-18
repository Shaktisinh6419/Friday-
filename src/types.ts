export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

export type AssistantState = 'disconnected' | 'idle' | 'listening' | 'speaking' | 'connecting';

export interface ToolCallRecord {
  id: string;
  name: string;
  url: string;
  siteName?: string;
  timestamp: Date;
  status: 'pending' | 'opened' | 'blocked';
}

export interface FridaySassQuote {
  state: AssistantState;
  text: string;
}
