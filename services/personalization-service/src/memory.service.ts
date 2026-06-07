import { Injectable } from '@nestjs/common';
import { prisma } from '@easy-developer/db';

@Injectable()
export class MemoryService {
  async getAll(userId: string) {
    return prisma.memoryEntry.findMany({ where: { userId }, orderBy: { importance: 'desc' } });
  }

  async create(userId: string, data: { content: string; category: string; importance?: number }) {
    return prisma.memoryEntry.create({
      data: { userId, content: data.content, category: data.category, importance: data.importance ?? 0.5 },
    });
  }

  async delete(id: string) { await prisma.memoryEntry.delete({ where: { id } }); }
}
