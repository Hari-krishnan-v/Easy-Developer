import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Ollama } from 'ollama';
import {
  LlmProvider,
  LlmCompletionOptions,
  LlmStreamChunk,
  LlmModelInfo,
} from '../llm-provider.interface';

@Injectable()
export class OllamaProvider implements LlmProvider, OnModuleInit {
  readonly name = 'ollama';
  private client: Ollama;
  private readonly logger = new Logger(OllamaProvider.name);

  constructor(private readonly config: ConfigService) {
    const baseUrl = this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434');
    this.client = new Ollama({ host: baseUrl });
  }

  async onModuleInit() {
    const available = await this.isAvailable();
    if (available) {
      this.logger.log('Ollama connection established');
      const models = await this.listModels();
      this.logger.log(`Available models: ${models.map((m) => m.name).join(', ') || 'none'}`);
    } else {
      this.logger.warn('Ollama is not available. Start Ollama to use AI features.');
    }
  }

  async generate(options: LlmCompletionOptions): Promise<string> {
    const response = await this.client.chat({
      model: options.model,
      messages: options.messages,
      options: {
        temperature: options.temperature ?? 0.7,
        num_predict: options.maxTokens ?? 2048,
        top_p: options.topP ?? 0.9,
        stop: options.stop,
      },
    });

    return response.message.content;
  }

  async *generateStream(
    options: LlmCompletionOptions,
  ): AsyncGenerator<LlmStreamChunk> {
    const response = await this.client.chat({
      model: options.model,
      messages: options.messages,
      stream: true,
      options: {
        temperature: options.temperature ?? 0.7,
        num_predict: options.maxTokens ?? 2048,
        top_p: options.topP ?? 0.9,
        stop: options.stop,
      },
    });

    for await (const chunk of response) {
      yield {
        content: chunk.message.content,
        done: chunk.done,
      };
    }
  }

  async embed(model: string, text: string): Promise<number[]> {
    const response = await this.client.embed({
      model,
      input: text,
    });
    return response.embeddings[0];
  }

  async embedBatch(model: string, texts: string[]): Promise<number[][]> {
    const response = await this.client.embed({
      model,
      input: texts,
    });
    return response.embeddings;
  }

  async listModels(): Promise<LlmModelInfo[]> {
    try {
      const response = await this.client.list();
      return response.models.map((m) => ({
        name: m.name,
        size: m.size,
        quantization: m.details?.quantization_level,
        family: m.details?.family,
        parameterCount: m.details?.parameter_size,
        isLoaded: true,
      }));
    } catch {
      return [];
    }
  }

  async *pullModel(
    modelName: string,
  ): AsyncGenerator<{ status: string; completed?: number; total?: number }> {
    const response = await this.client.pull({
      model: modelName,
      stream: true,
    });

    for await (const progress of response) {
      yield {
        status: progress.status,
        completed: progress.completed,
        total: progress.total,
      };
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      await this.client.list();
      return true;
    } catch {
      return false;
    }
  }
}
