import { ProviderConfig } from '../types.js';

export interface SendResult {
  success: boolean;
  error?: string;
  providerUsed: string;
  steps: string[]; // Step-by-step audit logs of the send operation
}

export interface WhatsAppProvider {
  send(recipient: string, message: string): Promise<SendResult>;
}

/**
 * Real WhatsApp Business Platform API Provider.
 * Connects to the Graph API using user-configured settings.
 */
export class WhatsAppBusinessProvider implements WhatsAppProvider {
  private phoneId: string;
  private accessToken: string;
  private templateName: string;

  constructor(config: ProviderConfig['whatsappBusiness']) {
    this.phoneId = config.phoneId;
    this.accessToken = config.accessToken;
    this.templateName = config.templateName;
  }

  async send(recipient: string, message: string): Promise<SendResult> {
    const steps: string[] = [];
    steps.push('Initializing official WhatsApp Business Platform connection...');
    steps.push(`Preparing request payload for recipient: ${recipient}`);

    if (!this.accessToken || !this.phoneId) {
      steps.push('FAILED: WhatsApp Business Credentials are not fully configured.');
      return {
        success: false,
        error: 'WhatsApp Business API Token or Phone ID is missing. Please update Provider Settings.',
        providerUsed: 'whatsapp_business',
        steps,
      };
    }

    try {
      steps.push(`Posting message template "${this.templateName}" or raw text via Graph API...`);
      
      const url = `https://graph.facebook.com/v18.0/${this.phoneId}/messages`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipient.replace('+', ''), // format numbers as digits
          type: 'text',
          text: {
            preview_url: false,
            body: message,
          },
        }),
      });

      const responseData = await response.json() as any;

      if (!response.ok) {
        const errorMsg = responseData?.error?.message || `HTTP ${response.status} Error`;
        steps.push(`FAILED: Graph API returned an error: "${errorMsg}"`);
        return {
          success: false,
          error: `WhatsApp API Error: ${errorMsg}`,
          providerUsed: 'whatsapp_business',
          steps,
        };
      }

      steps.push('SUCCESS: Graph API successfully accepted request.');
      steps.push(`Message ID: ${responseData?.messages?.[0]?.id || 'Unknown'}`);
      return {
        success: true,
        providerUsed: 'whatsapp_business',
        steps,
      };
    } catch (e: any) {
      steps.push(`FAILED: Network or system error: ${e.message || e}`);
      return {
        success: false,
        error: e.message || String(e),
        providerUsed: 'whatsapp_business',
        steps,
      };
    }
  }
}

/**
 * Playwright Automation Simulation Provider (Development only).
 * Simulates browser automation tasks with visual phase delays.
 */
export class PlaywrightSimulationProvider implements WhatsAppProvider {
  private browserType: 'chromium' | 'firefox';
  private headless: boolean;
  private speedMultiplier: number;

  constructor(config: ProviderConfig['playwrightSimulation']) {
    this.browserType = config.browserType;
    this.headless = config.headless;
    this.speedMultiplier = config.speed || 1;
  }

  private async sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms / this.speedMultiplier));
  }

  async send(recipient: string, message: string): Promise<SendResult> {
    const steps: string[] = [];
    
    steps.push(`Spinning up custom local Playwright driver (headless=${this.headless}, browser=${this.browserType})...`);
    await this.sleep(400);

    steps.push('Navigating to web.whatsapp.com and loading cached user session profile...');
    await this.sleep(600);

    steps.push('Verifying authentication: Session cache is active (QR scanner bypassed).');
    await this.sleep(300);

    steps.push(`Injecting DOM selector to query search pane for recipient "${recipient}"...`);
    await this.sleep(500);

    steps.push('Recipient found in chat index. Clicking chat window to focus editor.');
    await this.sleep(400);

    steps.push(`Simulating human keystroke sequences typing message: "${message.substring(0, 30)}${message.length > 30 ? '...' : ''}"`);
    await this.sleep(800);

    steps.push('Sending trigger events (Dispatching Return/Enter key)...');
    await this.sleep(300);

    // Simulate occasional random failures to make development debugging interesting and realistic
    const randomFailure = Math.random() < 0.05; // 5% failure chance for mock testing retries
    if (randomFailure) {
      steps.push('FAILED: Webpage timed out waiting for delivery status confirmation checkmark (single tick).');
      return {
        success: false,
        error: 'TimeoutException: WhatsApp Web failed to transmit package (possible network throttle).',
        providerUsed: 'playwright_automation_simulation',
        steps,
      };
    }

    steps.push('SUCCESS: Captured double grey tick status. Package safely transmitted.');
    steps.push('SUCCESS: Captured double blue check status. Recipient read message.');
    steps.push('Playwright automation session gracefully destroyed.');
    
    return {
      success: true,
      providerUsed: 'playwright_automation_simulation',
      steps,
    };
  }
}

/**
 * Factory helper to get active provider instance from current config database
 */
export function getActiveProvider(config: ProviderConfig): WhatsAppProvider {
  if (config.activeProvider === 'whatsapp_business') {
    return new WhatsAppBusinessProvider(config.whatsappBusiness);
  } else {
    return new PlaywrightSimulationProvider(config.playwrightSimulation);
  }
}
