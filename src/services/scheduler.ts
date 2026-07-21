import { Database } from '../db/db.js';
import { getActiveProvider } from './whatsapp.js';
import { ScheduledMessage } from '../types.js';

const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MINUTES = 2; // exponential backoff base

export class MessageScheduler {
  private static instance: MessageScheduler;
  private db: Database;
  private intervalId: NodeJS.Timeout | null = null;
  private isProcessing = false;

  private constructor() {
    this.db = Database.getInstance();
  }

  public static getInstance(): MessageScheduler {
    if (!MessageScheduler.instance) {
      MessageScheduler.instance = new MessageScheduler();
    }
    return MessageScheduler.instance;
  }

  /**
   * Starts the polling thread, scanning for due messages.
   * Runs every 10 seconds for snappy development feedback.
   */
  public start(pollIntervalMs = 10000): void {
    if (this.intervalId) return;

    console.log(`Starting background message scheduler (polling every ${pollIntervalMs / 1000}s)...`);
    this.intervalId = setInterval(() => {
      this.tick();
    }, pollIntervalMs);
  }

  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Background message scheduler stopped.');
    }
  }

  /**
   * Primary scheduler tick operation.
   * Checks for due messages, dispatches sends, updates state, and logs audits.
   */
  public async tick(): Promise<void> {
    if (this.isProcessing) return; // Prevent overlapping runs
    this.isProcessing = true;

    try {
      const messages = this.db.getMessages();
      const now = new Date();

      // Find due messages: status is pending and sendTime is in the past/now
      const dueMessages = messages.filter(
        (msg) => msg.status === 'pending' && new Date(msg.sendTime) <= now
      );

      if (dueMessages.length > 0) {
        console.log(`Scheduler: Found ${dueMessages.length} due message(s) to process.`);
      }

      for (const message of dueMessages) {
        await this.processMessage(message);
      }
    } catch (e) {
      console.error('Error in scheduler tick:', e);
    } finally {
      this.isProcessing = false;
    }
  }

  private async processMessage(message: ScheduledMessage): Promise<void> {
    const config = this.db.getConfig();
    const provider = getActiveProvider(config);

    console.log(`Scheduler: Dispatching message ID ${message.id} to ${message.recipient} via ${config.activeProvider}`);

    // Update message status to indicate dispatching in progress if needed (optional)
    const sendResult = await provider.send(message.recipient, message.message);

    if (sendResult.success) {
      console.log(`Scheduler: Successfully sent message ID ${message.id}`);

      // Update current message status to sent
      this.db.updateMessage(message.id, {
        status: 'sent',
        lastError: null,
      });

      // Write complete audit log
      this.db.createLog({
        messageId: message.id,
        recipient: message.recipient,
        status: 'success',
        attempt: message.retryCount + 1,
        error: null,
        provider: sendResult.providerUsed,
      });

      // Write steps detailed entries as separate audit records or combine them in developer notes
      sendResult.steps.forEach((step, idx) => {
        console.log(`  [Step ${idx + 1}] ${step}`);
      });

      // Handle recurrence: Automatically schedule next delivery node
      if (message.recurrence !== 'none') {
        this.scheduleNextRecurrence(message);
      }
    } else {
      console.warn(`Scheduler: Failed to send message ID ${message.id}. Error: ${sendResult.error}`);
      const nextAttemptNumber = message.retryCount + 1;

      // Register failed audit log
      this.db.createLog({
        messageId: message.id,
        recipient: message.recipient,
        status: 'failure',
        attempt: nextAttemptNumber,
        error: sendResult.error || 'Unknown Provider Error',
        provider: sendResult.providerUsed,
      });

      if (nextAttemptNumber < MAX_RETRIES) {
        // Calculate exponential backoff: Base * 2^attempt minutes
        const backoffMinutes = RETRY_BASE_DELAY_MINUTES * Math.pow(2, message.retryCount);
        const nextSendTime = new Date(Date.now() + backoffMinutes * 60 * 1000);

        console.log(`Scheduler: Scheduling retry ${nextAttemptNumber}/${MAX_RETRIES} for message ID ${message.id} in ${backoffMinutes} minutes (at ${nextSendTime.toISOString()})`);

        this.db.updateMessage(message.id, {
          retryCount: nextAttemptNumber,
          sendTime: nextSendTime.toISOString(),
          lastError: sendResult.error || 'Unknown Error',
          status: 'pending', // Re-evaluate in future ticks
        });
      } else {
        console.error(`Scheduler: Maximum retries reached for message ID ${message.id}. Marking as permanently failed.`);
        
        this.db.updateMessage(message.id, {
          status: 'failed',
          lastError: `Max retries reached. Last error: ${sendResult.error || 'Unknown Error'}`,
        });

        // If it's recurring, we still schedule the next major period!
        // This ensures a single failed occurrence doesn't kill the entire daily/weekly schedule.
        if (message.recurrence !== 'none') {
          this.scheduleNextRecurrence(message);
        }
      }
    }
  }

  private scheduleNextRecurrence(message: ScheduledMessage): void {
    const currentSendTime = new Date(message.sendTime);
    let nextSendTime = new Date(currentSendTime);

    switch (message.recurrence) {
      case 'daily':
        nextSendTime.setDate(nextSendTime.getDate() + 1);
        break;
      case 'weekly':
        nextSendTime.setDate(nextSendTime.getDate() + 7);
        break;
      case 'monthly':
        nextSendTime.setMonth(nextSendTime.getMonth() + 1);
        break;
    }

    // Skip any past date instances (just in case the server was offline for days)
    const now = new Date();
    while (nextSendTime <= now) {
      switch (message.recurrence) {
        case 'daily':
          nextSendTime.setDate(nextSendTime.getDate() + 1);
          break;
        case 'weekly':
          nextSendTime.setDate(nextSendTime.getDate() + 7);
          break;
        case 'monthly':
          nextSendTime.setMonth(nextSendTime.getMonth() + 1);
          break;
      }
    }

    console.log(`Scheduler: Recurrence detected (${message.recurrence}). Creating next instance scheduled for: ${nextSendTime.toISOString()}`);

    this.db.createMessage({
      recipient: message.recipient,
      message: message.message,
      sendTime: nextSendTime.toISOString(),
      recurrence: message.recurrence,
      status: 'pending',
      parentMessageId: message.id,
    });
  }
}
