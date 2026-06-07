import { Controller, Get, Put, Body, Headers } from '@nestjs/common';
import { PreferenceService } from './preference.service';

@Controller('preferences')
export class PreferenceController {
  constructor(private readonly preferenceService: PreferenceService) {}

  @Get()
  async getAll(@Headers('x-user-id') userId: string) { return this.preferenceService.getAll(userId); }

  @Put()
  async set(@Headers('x-user-id') userId: string, @Body() body: { key: string; value: any }) {
    return this.preferenceService.set(userId, body.key, body.value);
  }
}
