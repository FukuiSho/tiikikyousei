import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";

import {
  buildSuggestionPrompt,
  EventSuggestion,
  parseSuggestion,
  ruleBasedSuggestion,
  SuggestionInput,
} from "../lib/eventSuggestion";
import { app } from "../lib/firebase";

/** 使うモデル。新しいモデルに替えるときは EXPO_PUBLIC_GEMINI_MODEL で上書きする */
const MODELS = [process.env.EXPO_PUBLIC_GEMINI_MODEL, "gemini-2.5-flash", "gemini-flash-latest"].filter(
  (m): m is string => typeof m === "string" && m.length > 0
);
const TIMEOUT_MS = 15_000;

export type SuggestionResult = {
  suggestion: EventSuggestion;
  /** ai: Gemini が考えた / rule: AI が使えなかったのでアプリのルールで考えた */
  source: "ai" | "rule";
};

const withTimeout = <T,>(promise: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

const askGemini = async (model: string, prompt: string): Promise<string> => {
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const generative = getGenerativeModel(ai, {
    model,
    generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
  });
  const result = await withTimeout(generative.generateContent(prompt), TIMEOUT_MS);
  return result.response.text();
};

/**
 * 近くの人の趣味や季節から、イベントを 1 つ提案する。
 * Gemini（Firebase AI Logic）が使えないとき・答えが読めないときはルールで提案する。
 */
export const suggestEvent = async (input: SuggestionInput): Promise<SuggestionResult> => {
  const prompt = buildSuggestionPrompt(input);
  for (const model of MODELS) {
    try {
      const parsed = parseSuggestion(await askGemini(model, prompt), input.now);
      if (parsed) return { suggestion: parsed, source: "ai" };
    } catch (error) {
      console.warn(`AI のイベント提案に失敗しました（${model}）`, error);
    }
  }
  return { suggestion: ruleBasedSuggestion(input), source: "rule" };
};
