import { Controller, Post, Get, Delete, Param, Body, Query, Res, Headers } from '@nestjs/common';
import { Response } from 'express';
import { ChatService } from './chat.service';

@Controller('conversations')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  async create(
    @Headers('x-user-id') userId: string,
    @Body() body: { title?: string; model?: string },
  ): Promise<any> {
    return this.chatService.createConversation(userId, body.title, body.model);
  }

  @Get()
  async list(
    @Headers('x-user-id') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<any> {
    return this.chatService.listConversations(
      userId,
      limit ? parseInt(limit) : 50,
      offset ? parseInt(offset) : 0,
    );
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<any> {
    return this.chatService.getConversation(id);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    await this.chatService.deleteConversation(id);
    return { deleted: true };
  }

  @Post(':id/messages')
  async sendMessage(
    @Param('id') id: string,
    @Body() body: { content: string; systemPrompt?: string },
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      for await (const chunk of this.chatService.sendMessage(
        id,
        body.content,
        body.systemPrompt,
      )) {
        res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      }
    } catch (error) {
      res.write(
        `data: ${JSON.stringify({ type: 'error', content: (error as Error).message })}\n\n`,
      );
    }

    res.write('data: [DONE]\n\n');
    res.end();
  }
}
