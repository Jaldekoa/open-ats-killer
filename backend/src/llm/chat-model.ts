import { ChatAnthropic } from "@langchain/anthropic";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatOllama } from "@langchain/ollama";
import { ChatOpenAI } from "@langchain/openai";
import type { LlmConfig } from "@open-ats-killer/shared";
import type { Settings } from "../config";

export function isOpenAIReasoningModel(model: string): boolean {
  return /^o\d/.test(model) || /^gpt-(5|6)(?!-chat)/.test(model);
}

export function createChatModel(cfg: LlmConfig, settings: Settings): BaseChatModel {
  const maxRetries = 2;
  switch (cfg.provider) {
    case "anthropic":
      return new ChatAnthropic({
        apiKey: cfg.apiKey,
        model: cfg.model,
        maxTokens: settings.maxTokens,
        maxRetries,
      });
    case "openai":
      return new ChatOpenAI({
        apiKey: cfg.apiKey,
        model: cfg.model,
        maxTokens: settings.maxTokens,
        maxRetries,
        ...(isOpenAIReasoningModel(cfg.model) ? {} : { temperature: settings.temperature }),
      });
    case "google":
      return new ChatGoogleGenerativeAI({
        apiKey: cfg.apiKey,
        model: cfg.model,
        maxOutputTokens: settings.maxTokens,
        maxRetries,
        json: true,
      });
    case "ollama":
      return new ChatOllama({
        baseUrl: cfg.ollamaUrl,
        model: cfg.model,
        temperature: settings.temperature,
        numCtx: settings.ollamaNumCtx,
        format: "json",
        maxRetries,
      });
  }
}
