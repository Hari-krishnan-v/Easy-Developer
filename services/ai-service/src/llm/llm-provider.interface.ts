export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmCompletionOptions {
  model: string;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stop?: string[];
}

export interface LlmStreamChunk {
  content: string;
  done: boolean;
}

export interface LlmModelInfo {
  name: string;
  size: number;
  quantization?: string;
  family?: string;
  parameterCount?: string;
  isLoaded: boolean;
}

export interface LlmProvider {
  readonly name: string;

  generate(options: LlmCompletionOptions): Promise<string>;

  generateStream(
    options: LlmCompletionOptions,
  ): AsyncGenerator<LlmStreamChunk>;

  embed(model: string, text: string): Promise<number[]>;

  embedBatch(model: string, texts: string[]): Promise<number[][]>;

  listModels(): Promise<LlmModelInfo[]>;

  pullModel(modelName: string): AsyncGenerator<{ status: string; completed?: number; total?: number }>;

  isAvailable(): Promise<boolean>;
}
