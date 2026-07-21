import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ScheduledMessage, AuditLog, ProviderConfig } from '../types.js';

const DATA_FILE = path.join(process.cwd(), 'data.json');

interface User {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

interface DatabaseSchema {
  messages: ScheduledMessage[];
  logs: AuditLog[];
  config: ProviderConfig;
  users: User[];
}

const DEFAULT_CONFIG: ProviderConfig = {
  activeProvider: 'playwright_simulation',
  whatsappBusiness: {
    phoneId: '1234567890',
    accessToken: '',
    templateName: 'hello_world',
  },
  playwrightSimulation: {
    browserType: 'chromium',
    headless: true,
    speed: 1,
  },
};

export class Database {
  private static instance: Database;
  private data: DatabaseSchema;

  private constructor() {
    this.data = this.load();
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const fileContent = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(fileContent);
        // Ensure standard structure is present
        return {
          messages: parsed.messages || [],
          logs: parsed.logs || [],
          config: parsed.config || DEFAULT_CONFIG,
          users: parsed.users || [],
        };
      }
    } catch (e) {
      console.error('Error loading database file, initializing fresh store:', e);
    }

    const initialData: DatabaseSchema = {
      messages: [],
      logs: [],
      config: DEFAULT_CONFIG,
      users: [],
    };
    this.save(initialData);
    return initialData;
  }

  private save(data: DatabaseSchema): void {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error saving database to file:', e);
    }
  }

  private persist(): void {
    this.save(this.data);
  }

  // --- Scheduled Messages CRUD ---
  public getMessages(): ScheduledMessage[] {
    return this.data.messages;
  }

  public getMessageById(id: string): ScheduledMessage | undefined {
    return this.data.messages.find((m) => m.id === id);
  }

  public createMessage(message: Omit<ScheduledMessage, 'id' | 'createdAt' | 'updatedAt' | 'retryCount' | 'lastError'>): ScheduledMessage {
    const newMessage: ScheduledMessage = {
      ...message,
      id: crypto.randomUUID(),
      retryCount: 0,
      lastError: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.messages.push(newMessage);
    this.persist();
    return newMessage;
  }

  public updateMessage(id: string, updates: Partial<Omit<ScheduledMessage, 'id' | 'createdAt'>>): ScheduledMessage | null {
    const idx = this.data.messages.findIndex((m) => m.id === id);
    if (idx === -1) return null;

    const updatedMessage = {
      ...this.data.messages[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.data.messages[idx] = updatedMessage;
    this.persist();
    return updatedMessage;
  }

  public deleteMessage(id: string): boolean {
    const initialLen = this.data.messages.length;
    this.data.messages = this.data.messages.filter((m) => m.id !== id);
    if (this.data.messages.length !== initialLen) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- Audit Logs ---
  public getLogs(): AuditLog[] {
    return this.data.logs;
  }

  public createLog(log: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
    const newLog: AuditLog = {
      ...log,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    this.data.logs.unshift(newLog); // Newest first
    this.persist();
    return newLog;
  }

  // --- Provider Config ---
  public getConfig(): ProviderConfig {
    return this.data.config;
  }

  public updateConfig(config: Partial<ProviderConfig>): ProviderConfig {
    this.data.config = {
      ...this.data.config,
      ...config,
    };
    this.persist();
    return this.data.config;
  }

  // --- Auth & Users ---
  public getUsers(): User[] {
    return this.data.users;
  }

  public getUserByEmail(email: string): User | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  public createUser(email: string, passwordPlain: string): User {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(passwordPlain, salt, 1000, 64, 'sha512').toString('hex');

    const newUser: User = {
      id: crypto.randomUUID(),
      email: email.toLowerCase(),
      passwordHash: hash,
      salt: salt,
      createdAt: new Date().toISOString(),
    };

    this.data.users.push(newUser);
    this.persist();
    return newUser;
  }

  public verifyPassword(user: User, passwordPlain: string): boolean {
    const hash = crypto.pbkdf2Sync(passwordPlain, user.salt, 1000, 64, 'sha512').toString('hex');
    return user.passwordHash === hash;
  }
}
