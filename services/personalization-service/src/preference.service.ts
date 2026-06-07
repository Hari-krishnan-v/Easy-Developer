import { Injectable } from '@nestjs/common';
import { prisma } from '@easy-developer/db';

@Injectable()
export class PreferenceService {
  async getAll(userId: string) {
    const prefs = await prisma.userPreference.findMany({ where: { userId } });
    const result: Record<string, any> = {};
    for (const p of prefs) result[p.key] = p.value;
    return result;
  }

  async set(userId: string, key: string, value: any) {
    return prisma.userPreference.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, value },
      update: { value },
    });
  }
}
