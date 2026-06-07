import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as os from 'os';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

interface WeatherData {
  temp: number;
  feelsLike: number;
  description: string;
  humidity: number;
  city: string;
}

interface NewsItem {
  title: string;
  url: string;
  points?: number;
}

// Offline fallback data — dev tips, coding facts, productivity tips
const OFFLINE_FACTS = [
  'The first computer program was written by Ada Lovelace in 1843, over a century before digital computers existed.',
  'Git was created by Linus Torvalds in 2005. He wrote the initial version in just 10 days.',
  'TypeScript was first released by Microsoft in October 2012. It is now used by over 80% of JavaScript developers.',
  'The term "bug" in computing dates back to 1947, when a moth was found in the Harvard Mark II computer.',
  'The average developer spends 35-50% of their time debugging code.',
  'The first website ever created is still online at info.cern.ch.',
  'JavaScript was created in just 10 days by Brendan Eich in 1995.',
  'The name "Python" comes from Monty Python, not the snake.',
  'There are over 700 programming languages in existence today.',
  'The QWERTY keyboard layout was designed in 1873 to prevent typewriter jams.',
  'NestJS was inspired by Angular and brings similar architectural patterns to Node.js.',
  'Prisma generates type-safe database clients, catching SQL errors at compile time.',
  'The average software project has 15-50 bugs per 1000 lines of code.',
  'Code reviews catch about 60% of defects — making them one of the most effective QA practices.',
  'Taking a 5-minute break every 25 minutes (Pomodoro technique) can boost productivity by 25%.',
  'Rubber duck debugging works because explaining code forces you to think about it differently.',
  'The V8 JavaScript engine compiles JS to machine code, making Node.js surprisingly fast.',
  'WebSocket connections use 100x less overhead than HTTP polling for real-time communication.',
  'Ollama lets you run LLMs locally with zero cloud dependency — perfect for privacy and offline use.',
  'Docker containers share the host OS kernel, making them much lighter than virtual machines.',
];

const OFFLINE_TIPS = [
  'Consider adding more unit tests — aim for at least 80% coverage on critical paths.',
  'Have you committed your recent changes? Small, frequent commits make debugging easier.',
  'Time for a stretch break? Your body will thank you.',
  'Review your TODO comments — old ones tend to become tech debt.',
  'Check your error handling — are you catching and logging errors gracefully?',
  'Consider running a security scan on your dependencies with `npm audit`.',
  'Document any non-obvious code decisions — your future self will appreciate it.',
  'Is your .env file in .gitignore? Double-check to avoid leaking secrets.',
];

@Injectable()
export class ExternalDataService {
  private readonly logger = new Logger(ExternalDataService.name);
  private cache = new Map<string, CacheEntry<any>>();
  private readonly weatherApiKey: string;
  private readonly city: string;
  private isOnline = true;
  private lastOnlineCheck = 0;
  private readonly ONLINE_CHECK_INTERVAL = 60000; // 1 min

  constructor(private readonly config: ConfigService) {
    this.weatherApiKey = this.config.get<string>('OPENWEATHERMAP_API_KEY', '');
    this.city = this.config.get<string>('AGENT_CITY', 'London');
  }

  /**
   * Check internet connectivity (cached for 1 minute).
   */
  async checkOnline(): Promise<boolean> {
    const now = Date.now();
    if (now - this.lastOnlineCheck < this.ONLINE_CHECK_INTERVAL) {
      return this.isOnline;
    }
    this.lastOnlineCheck = now;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      await fetch('https://dns.google/resolve?name=example.com', { signal: controller.signal });
      clearTimeout(timeout);
      this.isOnline = true;
    } catch {
      this.isOnline = false;
    }
    return this.isOnline;
  }

  getIsOnline(): boolean {
    return this.isOnline;
  }

  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (entry && entry.expiresAt > Date.now()) {
      return entry.data as T;
    }
    this.cache.delete(key);
    return null;
  }

  private setCache<T>(key: string, data: T, ttlMs: number) {
    this.cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  }

  async getWeather(): Promise<WeatherData | null> {
    const cached = this.getCached<WeatherData>('weather');
    if (cached) return cached;

    if (!this.weatherApiKey) {
      return { temp: 0, feelsLike: 0, description: 'Weather API key not configured', humidity: 0, city: this.city };
    }

    try {
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(this.city)}&appid=${this.weatherApiKey}&units=metric`,
      );
      if (!res.ok) return null;

      const data: any = await res.json();
      const weather: WeatherData = {
        temp: Math.round(data.main.temp),
        feelsLike: Math.round(data.main.feels_like),
        description: data.weather?.[0]?.description || 'unknown',
        humidity: data.main.humidity,
        city: data.name,
      };

      this.setCache('weather', weather, 5 * 60 * 1000); // 5 min TTL
      return weather;
    } catch (err: any) {
      this.logger.error(`Weather fetch failed: ${err.message}`);
      return null;
    }
  }

  async getTopHackerNews(count = 5): Promise<NewsItem[]> {
    const cached = this.getCached<NewsItem[]>('hn-top');
    if (cached) return cached;

    try {
      const res = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
      if (!res.ok) return [];

      const ids: number[] = await res.json() as number[];
      const topIds = ids.slice(0, count);

      const items = await Promise.all(
        topIds.map(async (id) => {
          try {
            const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
            const item: any = await r.json();
            return { title: item.title, url: item.url || `https://news.ycombinator.com/item?id=${id}`, points: item.score };
          } catch {
            return null;
          }
        }),
      );

      const news = items.filter(Boolean) as NewsItem[];
      this.setCache('hn-top', news, 30 * 60 * 1000); // 30 min TTL
      return news;
    } catch (err: any) {
      this.logger.error(`HN fetch failed: ${err.message}`);
      return [];
    }
  }

  async getAINews(count = 3): Promise<NewsItem[]> {
    const cached = this.getCached<NewsItem[]>('ai-news');
    if (cached) return cached;

    try {
      const res = await fetch('https://hn.algolia.com/api/v1/search?query=AI&tags=story&hitsPerPage=' + count);
      if (!res.ok) return [];

      const data: any = await res.json();
      const news: NewsItem[] = (data.hits || []).map((hit: any) => ({
        title: hit.title,
        url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        points: hit.points,
      }));

      this.setCache('ai-news', news, 30 * 60 * 1000);
      return news;
    } catch (err: any) {
      this.logger.error(`AI news fetch failed: ${err.message}`);
      return [];
    }
  }

  async getRandomFact(): Promise<string> {
    const cached = this.getCached<string>('fact');
    if (cached) return cached;

    try {
      const res = await fetch('https://uselessfacts.jsph.pl/random.json');
      if (!res.ok) return 'Did you know? The first computer bug was an actual bug — a moth found in a Harvard Mark II in 1947.';

      const data: any = await res.json();
      const fact = data.text || 'No fact available';
      this.setCache('fact', fact, 60 * 60 * 1000); // 1 hour TTL
      return fact;
    } catch {
      return 'Did you know? TypeScript was first released in October 2012.';
    }
  }

  async getBriefing(): Promise<string> {
    const online = await this.checkOnline();

    if (!online) {
      return this.getOfflineBriefing();
    }

    const [weather, topNews, aiNews, fact] = await Promise.all([
      this.getWeather(),
      this.getTopHackerNews(3),
      this.getAINews(2),
      this.getRandomFact(),
    ]);

    const parts: string[] = [];

    if (weather) {
      parts.push(`Weather in ${weather.city}: ${weather.temp}°C, ${weather.description}. Feels like ${weather.feelsLike}°C.`);
    }

    if (topNews.length > 0) {
      parts.push(`Top tech news: ${topNews.map(n => n.title).join(' | ')}`);
    }

    if (aiNews.length > 0) {
      parts.push(`AI headlines: ${aiNews.map(n => n.title).join(' | ')}`);
    }

    parts.push(`Fun fact: ${fact}`);

    return parts.join('\n\n');
  }

  /**
   * Get a briefing when offline — uses local system info and stored facts.
   */
  getOfflineBriefing(): string {
    const parts: string[] = [];

    // System status
    const uptimeHours = Math.round(os.uptime() / 3600);
    const freeMemGB = (os.freemem() / (1024 * 1024 * 1024)).toFixed(1);
    const totalMemGB = (os.totalmem() / (1024 * 1024 * 1024)).toFixed(1);
    const cpus = os.cpus().length;
    const loadAvg = os.loadavg()[0].toFixed(2);
    parts.push(
      `System status: ${cpus} CPUs, load ${loadAvg}, ` +
      `${freeMemGB}/${totalMemGB} GB RAM free, uptime ${uptimeHours}h.`
    );

    // Offline notice
    parts.push('Currently offline — no internet connection detected. All AI features use local Ollama.');

    // Random dev fact
    const fact = OFFLINE_FACTS[Math.floor(Math.random() * OFFLINE_FACTS.length)];
    parts.push(`Dev fact: ${fact}`);

    // Random tip
    const tip = OFFLINE_TIPS[Math.floor(Math.random() * OFFLINE_TIPS.length)];
    parts.push(`Tip: ${tip}`);

    return parts.join('\n\n');
  }

  /**
   * Get a random offline fact.
   */
  getOfflineFact(): string {
    return OFFLINE_FACTS[Math.floor(Math.random() * OFFLINE_FACTS.length)];
  }

  /**
   * Get system info for offline briefings.
   */
  getSystemInfo(): Record<string, any> {
    return {
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus().length,
      totalMemGB: (os.totalmem() / (1024 * 1024 * 1024)).toFixed(1),
      freeMemGB: (os.freemem() / (1024 * 1024 * 1024)).toFixed(1),
      uptimeHours: Math.round(os.uptime() / 3600),
      hostname: os.hostname(),
      loadAvg: os.loadavg().map(l => l.toFixed(2)),
    };
  }
}
