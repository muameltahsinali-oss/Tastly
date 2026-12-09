import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { AiProviderError, type AiJsonRequest, type AiJsonResult, type AiProvider } from "./provider";

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const key = serverEnv().GEMINI_API_KEY;
  if (!key) throw new AiProviderError("not_configured");
  client ??= new GoogleGenAI({ apiKey: key });
  return client;
}

export const geminiProvider: AiProvider = {
  name: "gemini",
  async generateJson(req: AiJsonRequest, signal: AbortSignal): Promise<AiJsonResult> {
    const env = serverEnv();
    const model = req.model === "fast" ? env.GEMINI_FAST_MODEL : env.GEMINI_MODEL;
    try {
      const res = await getClient().models.generateContent({
        model,
        contents: [{ role: "user", parts: req.parts }],
        config: {
          systemInstruction: req.system,
          responseMimeType: "application/json",
          responseJsonSchema: req.jsonSchema,
          temperature: req.temperature ?? 0.2,
          maxOutputTokens: req.maxOutputTokens ?? 8192,
          abortSignal: signal,
        },
      });
      const text = res.text;
      if (!text) {
        const reason = res.candidates?.[0]?.finishReason ?? res.promptFeedback?.blockReason;
        throw new AiProviderError(reason && /SAFETY|BLOCK|PROHIBITED/i.test(String(reason)) ? "blocked" : "bad_output", String(reason ?? "empty"));
      }
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        throw new AiProviderError("bad_output", "invalid json", true);
      }
      return {
        data,
        model,
        usage: {
          input: res.usageMetadata?.promptTokenCount ?? 0,
          output: (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0),
        },
      };
    } catch (e) {
      if (e instanceof AiProviderError) throw e;
      if (signal.aborted) throw new AiProviderError("timeout");
      if (e instanceof ApiError) {
        if (e.status === 429) throw new AiProviderError("rate_limited", "upstream 429", true);
        if (e.status >= 500) throw new AiProviderError("upstream", `upstream ${e.status}`, true);
        if (e.status === 401 || e.status === 403) throw new AiProviderError("not_configured", `auth ${e.status}`);
        // Keep Google's reason (never contains the key) so 4xx problems are diagnosable from logs.
        throw new AiProviderError("upstream", `upstream ${e.status}: ${String(e.message).slice(0, 300)}`);
      }
      throw new AiProviderError("upstream", e instanceof Error ? e.name : "unknown", true);
    }
  },
};
