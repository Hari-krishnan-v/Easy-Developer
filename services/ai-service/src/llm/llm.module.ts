import { Module, Global } from '@nestjs/common';
import { LlmService } from './llm.service';
import { LlmController } from './llm.controller';
import { OllamaProvider } from './providers/ollama.provider';
import { ContextWindowService } from './context/context-window.service';
import { TokenCounterService } from './context/token-counter.service';
import { PromptTemplateService } from './prompt/prompt-template.service';

@Global()
@Module({
  controllers: [LlmController],
  providers: [
    LlmService,
    OllamaProvider,
    ContextWindowService,
    TokenCounterService,
    PromptTemplateService,
  ],
  exports: [
    LlmService,
    ContextWindowService,
    TokenCounterService,
    PromptTemplateService,
  ],
})
export class LlmModule {}
