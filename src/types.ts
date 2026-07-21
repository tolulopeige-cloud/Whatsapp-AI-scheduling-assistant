export interface ScheduledMessage {
  id: string;
  recipient: string;
  message: string;
  sendTime: string; // ISO 8601 string
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  retryCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  parentMessageId?: string | null;
}

export interface AuditLog {
  id: string;
  messageId: string;
  recipient: string;
  status: 'success' | 'failure';
  attempt: number;
  error: string | null;
  provider: string;
  timestamp: string; // ISO 8601 string
}

export interface ProviderConfig {
  activeProvider: 'whatsapp_business' | 'playwright_simulation';
  whatsappBusiness: {
    phoneId: string;
    accessToken: string;
    templateName: string;
  };
  playwrightSimulation: {
    browserType: 'chromium' | 'firefox';
    headless: boolean;
    speed: number; // multiplier
  };
}

export interface ParsedMessageRequest {
  recipient: string;
  message: string;
  sendTime: string; // ISO string representing parsed datetime
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  explanation: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
  parsedResult?: ParsedMessageRequest;
}

export interface DashboardStats {
  pending: number;
  sent: number;
  failed: number;
  recurring: number;
}
