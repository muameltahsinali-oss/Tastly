import "server-only";

/** Provider-agnostic contract. Swap implementations without touching features. */
export type AiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export type AiJsonRequest = {
  model: "default" | "fast";
  system: string;
  parts: AiPart[];
  jsonSchema: unknown;
  temperature?: number;
  maxOutputTokens?: number;
};

export type AiJsonResult = {
  data: unknown;
  model: string;
  usage: { input: number; output: number };
};

export interface AiProvider {
  name: string;
  generateJson(req: AiJsonRequest, signal: AbortSignal): Promise<AiJsonResult>;
}

export class AiProviderError extends Error {
  constructor(
    public kind: "not_configured" | "rate_limited" | "timeout" | "bad_output" | "blocked" | "upstream",
    message?: string,
    public retryable = false,
  ) {
    super(message ?? kind);
  }
}
