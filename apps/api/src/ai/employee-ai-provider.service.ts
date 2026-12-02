import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export type AiContext = {
  category: string;
  question: string;
  retrievedAt: string;
  data: unknown;
  freshness?: string;
};

@Injectable()
export class EmployeeAiProviderService {
  private readonly endpoint = process.env.AI_PROVIDER_URL?.replace(/\/$/, '');
  private readonly apiKey = process.env.AI_PROVIDER_API_KEY;
  private readonly model = process.env.AI_PROVIDER_MODEL;

  isConfigured(): boolean {
    return Boolean(this.endpoint && this.apiKey && this.model);
  }

  async answer(context: AiContext): Promise<string> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException({
        code: 'AI_PROVIDER_NOT_CONFIGURED',
        message: 'AI assistance is currently unavailable because no AI provider is configured for this workspace.',
      });
    }

    const response = await fetch(`${this.endpoint}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.1,
        messages: [
          {
            role: 'system',
            content: 'You are PeoplePilot AI HR Assistant. Answer only from the supplied live HR context. Never invent values, dates, policies, statuses, or records. If the context does not contain an answer, say that it is unavailable. Do not reveal IDs, document contents, secrets, or sensitive identifiers. Keep answers concise and mention the data freshness when useful.',
          },
          { role: 'user', content: JSON.stringify(context) },
        ],
      }),
    });
    if (!response.ok) throw new ServiceUnavailableException({ code: 'AI_PROVIDER_UNAVAILABLE', message: 'The configured AI provider is temporarily unavailable.' });
    const body = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const answer = body.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) throw new ServiceUnavailableException({ code: 'AI_PROVIDER_EMPTY_RESPONSE', message: 'The configured AI provider returned no answer.' });
    return answer.trim();
  }
}
