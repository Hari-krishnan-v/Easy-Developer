import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OllamaProvider } from './providers/ollama.provider';
import {
  LlmCompletionOptions,
  LlmStreamChunk,
  LlmModelInfo,
  LlmMessage,
} from './llm-provider.interface';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(
    private readonly ollama: OllamaProvider,
    private readonly config: ConfigService,
  ) {}

  get defaultCodeModel(): string {
    return this.config.get<string>('CODE_MODEL', 'qwen2.5-coder:1.5b');
  }

  get defaultGeneralModel(): string {
    return this.config.get<string>('GENERAL_MODEL', 'qwen2.5-coder:1.5b');
  }

  get defaultEmbeddingModel(): string {
    return this.config.get<string>('EMBEDDING_MODEL', 'bge-small-en-v1.5');
  }

  async generate(options: LlmCompletionOptions): Promise<string> {
    return this.ollama.generate(options);
  }

  async *generateStream(options: LlmCompletionOptions): AsyncGenerator<LlmStreamChunk> {
    yield* this.ollama.generateStream(options);
  }

  async chat(
    messages: LlmMessage[],
    model?: string,
    options?: Partial<LlmCompletionOptions>,
  ): Promise<string> {
    return this.generate({
      model: model || this.defaultCodeModel,
      messages,
      ...options,
    });
  }

  async *chatStream(
    messages: LlmMessage[],
    model?: string,
    options?: Partial<LlmCompletionOptions>,
  ): AsyncGenerator<LlmStreamChunk> {
    yield* this.generateStream({
      model: model || this.defaultCodeModel,
      messages,
      ...options,
    });
  }

  async embed(text: string, model?: string): Promise<number[]> {
    return this.ollama.embed(model || this.defaultEmbeddingModel, text);
  }

  async embedBatch(texts: string[], model?: string): Promise<number[][]> {
    return this.ollama.embedBatch(model || this.defaultEmbeddingModel, texts);
  }

  async listModels(): Promise<LlmModelInfo[]> {
    return this.ollama.listModels();
  }

  async pullModel(modelName: string) {
    return this.ollama.pullModel(modelName);
  }

  async isAvailable(): Promise<boolean> {
    return this.ollama.isAvailable();
  }
}
