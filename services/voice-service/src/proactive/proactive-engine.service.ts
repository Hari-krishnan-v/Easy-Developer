import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { ExternalDataService } from './external-data.service';

@Injectable()
export class ProactiveEngineService {
  private readonly logger = new Logger(ProactiveEngineService.name);
  private enabled: boolean;
  private onMessageCallback: ((message: any) => void) | null = null;
  private connectedUserCount = 0;

  constructor(
    private readonly config: ConfigService,
    private readonly externalData: ExternalDataService,
  ) {
    this.enabled = this.config.get<string>('AGENT_PROACTIVE_ENABLED', 'false') === 'true';
  }

  onMessage(callback: (message: any) => void) {
    this.onMessageCallback = callback;
  }

  setConnectedUsers(count: number) {
    this.connectedUserCount = count;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private emit(type: string, title: string, message: string, priority = 'normal') {
    if (!this.onMessageCallback || !this.enabled) return;
    this.onMessageCallback({
      id: `proactive-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      message,
      priority,
      timestamp: new Date().toISOString(),
    });
  }

  // Morning briefing at 9 AM
  @Cron('0 9 * * *')
  async morningBriefing() {
    if (!this.enabled || this.connectedUserCount === 0) return;
    this.logger.log('Sending morning briefing');

    const briefing = await this.externalData.getBriefing();
    this.emit('briefing', 'Good Morning Briefing', briefing, 'normal');
  }

  // Midday check-in
  @Cron('0 13 * * *')
  async middayCheckin() {
    if (!this.enabled || this.connectedUserCount === 0) return;
    this.emit('reminder', 'Afternoon Check-in', "How's the afternoon going? Remember to take a break and stretch!", 'low');
  }

  // Late night reminder
  @Cron('0 23 * * *')
  async lateNightReminder() {
    if (!this.enabled || this.connectedUserCount === 0) return;
    this.emit(
      'reminder',
      'Late Night Reminder',
      "It's getting late, sir. A well-rested developer writes better code. Consider wrapping up for tonight.",
      'normal',
    );
  }

  async triggerBriefing(): Promise<string> {
    const briefing = await this.externalData.getBriefing();
    this.emit('briefing', 'Quick Briefing', briefing, 'normal');
    return briefing;
  }

  async triggerWeather(): Promise<string> {
    const weather = await this.externalData.getWeather();
    if (!weather) return 'Weather data unavailable.';
    const msg = `Weather in ${weather.city}: ${weather.temp}°C, ${weather.description}. Humidity: ${weather.humidity}%.`;
    return msg;
  }
}
