import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/chat',
})
export class ChatGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly chatService: ChatService) {}

  @SubscribeMessage('sendMessage')
  async handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      conversationId: string;
      content: string;
      systemPrompt?: string;
    },
  ) {
    try {
      for await (const chunk of this.chatService.sendMessage(
        data.conversationId,
        data.content,
        data.systemPrompt,
      )) {
        client.emit('chunk', chunk);
      }
    } catch (error) {
      client.emit('chunk', {
        type: 'error',
        content: (error as Error).message,
      });
    }
  }
}
