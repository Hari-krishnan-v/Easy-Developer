import { Controller, Post, Body, Get, Headers, Query, Logger } from '@nestjs/common';
import { SttService } from './stt.service';
import { TtsService } from './tts.service';
import { AgentBrainService } from './agent/agent-brain.service';

@Controller('voice')
export class VoiceController {
  private readonly logger = new Logger(VoiceController.name);

  constructor(
    private readonly stt: SttService,
    private readonly tts: TtsService,
    private readonly agentBrain: AgentBrainService,
  ) {}

  @Get('status')
  async getStatus() {
    const ollamaOk = await this.agentBrain.checkOllamaHealth();
    return {
      stt: { available: this.stt.isAvailable(), engine: this.stt.getEngine() },
      tts: { available: this.tts.isAvailable(), engine: this.tts.getEngine() },
      llm: { available: ollamaOk, engine: 'ollama' },
      offlineCapable: true,
      engines: {
        whisper: this.stt.isWhisperAvailable(),
        webSpeech: true,
        piper: this.tts.isPiperAvailable(),
        ollama: ollamaOk,
      },
    };
  }

  @Post('chat')
  async chat(
    @Headers('x-user-id') userId: string,
    @Body() body: { text: string; conversationId?: string; execute?: boolean },
  ) {
    const result = await this.agentBrain.processInput(
      userId || 'anonymous',
      body.text,
      body.conversationId,
    );

    const executionResults: Array<{ action: string; success: boolean; output?: string; error?: string }> = [];

    // Auto-execute safe actions if execute flag is true (default: true)
    if (body.execute !== false && result.actions && result.actions.length > 0) {
      for (const action of result.actions) {
        if (!action.requiresApproval) {
          this.logger.log(`Auto-executing: ${action.type} — ${action.command}`);
          const execResult = await this.agentBrain.executeAction(action);
          executionResults.push({
            action: action.command,
            success: execResult.success,
            output: execResult.output,
            error: execResult.error,
          });
        }
      }
    }

    return {
      reply: result.text,
      mood: result.mood,
      actions: result.actions,
      executionResults,
      conversationId: result.conversationId,
    };
  }

  @Post('transcribe')
  async transcribe(@Body() body: { audio: string }) {
    const buffer = Buffer.from(body.audio, 'base64');
    return this.stt.transcribe(buffer);
  }

  @Get('voices')
  async getVoices() {
    return this.tts.getAvailableVoices();
  }
}
