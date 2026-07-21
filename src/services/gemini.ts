import { GoogleGenAI, Type } from '@google/genai';
import { ParsedMessageRequest } from '../types.js';

// Initialize the GoogleGenAI client with correct options
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

/**
 * Parses natural language input into structured WhatsApp schedule elements.
 * Uses dynamic server time to accurately resolve relative dates/times.
 */
export async function parseScheduleRequest(
  inputText: string,
  clientLocalTimeISO?: string
): Promise<ParsedMessageRequest> {
  const referenceTime = clientLocalTimeISO || new Date().toISOString();

  const prompt = `
You are an expert NLP parser for a WhatsApp Scheduling application.
Analyze the user's scheduling request and extract:
1. Recipient phone number (format with country code, e.g., "+15551234567" or "15551234567"). If the user mentions a name or if a number is incomplete, extract what you can or leave as empty string.
2. The exact message content the user wants to send. Keep it exactly as requested.
3. The scheduled send time. Calculate the absolute send datetime as an ISO 8601 string based on the current reference time.
4. Recurrence pattern ('none', 'daily', 'weekly', 'monthly').

Current reference time context: ${referenceTime}

User scheduling request: "${inputText}"
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recipient: {
              type: Type.STRING,
              description: 'Target phone number in international format, e.g., +15551234567. Use empty string if not found.',
            },
            message: {
              type: Type.STRING,
              description: 'The body of the message to send.',
            },
            sendTime: {
              type: Type.STRING,
              description: 'Absolute send date and time in ISO 8601 format (e.g. 2026-07-22T09:00:00.000Z), calculated relative to the reference time.',
            },
            recurrence: {
              type: Type.STRING,
              description: 'Recurrence frequency: none, daily, weekly, or monthly.',
            },
            explanation: {
              type: Type.STRING,
              description: 'A human-friendly explanation of what was scheduled, e.g., "I\'ve scheduled your message to +15551234567 to send on Wednesday, July 22nd at 9:00 AM (daily recurrence)."',
            },
          },
          required: ['recipient', 'message', 'sendTime', 'recurrence', 'explanation'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    const parsed: ParsedMessageRequest = JSON.parse(text.trim());
    
    // Normalize recurrence value
    const normalizedRecurrence = (parsed.recurrence || 'none').toLowerCase();
    if (['none', 'daily', 'weekly', 'monthly'].includes(normalizedRecurrence)) {
      parsed.recurrence = normalizedRecurrence as 'none' | 'daily' | 'weekly' | 'monthly';
    } else {
      parsed.recurrence = 'none';
    }

    return parsed;
  } catch (error: any) {
    console.error('Error parsing schedule request via Gemini:', error);
    // Provide a polite error fallback
    return {
      recipient: '',
      message: '',
      sendTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // fallback to 1 hour from now
      recurrence: 'none',
      explanation: `Sorry, I couldn't understand that request fully. Please try phrasing it like "Schedule a message to +123456789 tomorrow at 9 AM saying Happy Birthday." Error details: ${error.message || error}`,
    };
  }
}
