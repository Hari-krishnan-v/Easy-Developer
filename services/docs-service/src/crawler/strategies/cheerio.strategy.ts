import { Injectable, Logger } from '@nestjs/common';
import * as cheerio from 'cheerio';
import axios from 'axios';
import * as https from 'https';

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const STOP_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for',
  'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his',
  'by', 'from', 'they', 'we', 'say', 'her', 'she', 'or', 'an', 'will', 'my',
  'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up', 'out', 'if',
  'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make', 'can', 'like',
  'time', 'no', 'just', 'him', 'know', 'take', 'people', 'into', 'year',
  'your', 'good', 'some', 'could', 'them', 'see', 'other', 'than', 'then',
  'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back',
  'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even',
  'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'us',
  'are', 'was', 'were', 'been', 'has', 'had', 'did', 'does', 'more', 'very',
  'may', 'must', 'should', 'shall', 'each', 'every', 'both', 'few', 'much',
  'many', 'such', 'own', 'same', 'here', 'where', 'why', 'still', 'too',
  'those', 'being', 'through', 'between', 'before', 'while', 'since', 'until',
  'during', 'without', 'within', 'along', 'around', 'among', 'however',
  'although', 'though', 'already', 'yet', 'whether', 'once', 'might',
  'using', 'used', 'uses', 'able', 'www', 'http', 'https', 'com', 'org',
  'html', 'page', 'site', 'click', 'home', 'menu', 'main', 'search',
  'skip', 'content', 'navigation', 'footer', 'header', 'sidebar',
]);

export interface SeoMetrics {
  title: string | null;
  titleLength: number;
  metaDescription: string | null;
  metaDescLength: number;
  h1Count: number;
  h2Count: number;
  h3Count: number;
  imgCount: number;
  imgWithoutAlt: number;
  internalLinks: number;
  externalLinks: number;
  wordCount: number;
  hasCanonical: boolean;
  canonicalUrl: string | null;
  hasRobotsMeta: boolean;
  robotsContent: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  twitterCard: string | null;
  loadTimeMs: number;
  contentLength: number;
  seoScore: number;
  issues: string[];
  keywords: ExtractedKeyword[];
}

export interface ExtractedKeyword {
  keyword: string;
  category: 'meta' | 'title' | 'heading' | 'content' | 'long_tail';
  frequency: number;
}

interface CrawledPage {
  url: string;
  title: string;
  content: string;
  seo: SeoMetrics;
}

@Injectable()
export class CheerioCrawlStrategy {
  private readonly logger = new Logger(CheerioCrawlStrategy.name);

  async crawl(
    startUrl: string,
    maxPages: number,
    maxDepth: number,
  ): Promise<CrawledPage[]> {
    const visited = new Set<string>();
    const pages: CrawledPage[] = [];
    const queue: { url: string; depth: number }[] = [
      { url: startUrl, depth: 0 },
    ];

    const baseUrl = new URL(startUrl);

    while (queue.length > 0 && pages.length < maxPages) {
      const item = queue.shift();
      if (!item) break;

      const { url, depth } = item;
      if (visited.has(url) || depth > maxDepth) continue;
      visited.add(url);

      try {
        const fetchStart = Date.now();
        const response = await axios.get(url, {
          headers: { 'User-Agent': 'EasyDeveloper-Crawler/1.0' },
          timeout: 10000,
          maxRedirects: 5,
          validateStatus: (status) => status < 400,
          responseType: 'text',
          httpsAgent,
        });
        const loadTimeMs = Date.now() - fetchStart;

        const contentType = response.headers['content-type'] || '';
        if (!contentType.includes('text/html')) continue;

        const html = response.data;
        const $ = cheerio.load(html);

        // Extract SEO data from raw HTML before removing elements
        const seo = this.extractSeoData($, url, baseUrl.hostname, loadTimeMs, html.length);

        // Remove script, style, nav, footer, header
        $('script, style, nav, footer, header, aside, .sidebar, .nav, .footer, .header').remove();

        const title = $('title').text().trim() || $('h1').first().text().trim() || url;
        const content = this.extractMainContent($);

        // Always include page for SEO analysis; content may be thin
        pages.push({ url, title, content: content || '', seo });
        this.logger.debug(`Crawled: ${url} (${content.length} chars, SEO score: ${seo.seoScore})`);

        // Extract links for further crawling
        if (depth < maxDepth) {
          $('a[href]').each((_, el) => {
            try {
              const href = $(el).attr('href');
              if (!href) return;

              const absoluteUrl = new URL(href, url);
              // Only follow same-domain links
              if (
                absoluteUrl.hostname === baseUrl.hostname &&
                !visited.has(absoluteUrl.href) &&
                !absoluteUrl.hash &&
                !absoluteUrl.href.match(/\.(pdf|zip|png|jpg|gif|svg|css|js)$/i)
              ) {
                queue.push({ url: absoluteUrl.href, depth: depth + 1 });
              }
            } catch {
              // Invalid URL, skip
            }
          });
        }
      } catch (error) {
        this.logger.warn(`Failed to crawl ${url}: ${(error as Error).message}`);
      }
    }

    return pages;
  }

  private extractSeoData(
    $: cheerio.CheerioAPI,
    pageUrl: string,
    baseHostname: string,
    loadTimeMs: number,
    contentLength: number,
  ): SeoMetrics {
    const issues: string[] = [];

    // Title
    const title = $('title').text().trim() || null;
    const titleLength = title ? title.length : 0;

    // Meta description
    const metaDescription = $('meta[name="description"]').attr('content')?.trim() || null;
    const metaDescLength = metaDescription ? metaDescription.length : 0;

    // Heading counts
    const h1Count = $('h1').length;
    const h2Count = $('h2').length;
    const h3Count = $('h3').length;

    // Images
    const imgCount = $('img').length;
    let imgWithoutAlt = 0;
    $('img').each((_, el) => {
      const alt = $(el).attr('alt');
      if (!alt || alt.trim() === '') {
        imgWithoutAlt++;
      }
    });

    // Links
    let internalLinks = 0;
    let externalLinks = 0;
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;
      try {
        const linkUrl = new URL(href, pageUrl);
        if (linkUrl.hostname === baseHostname) {
          internalLinks++;
        } else {
          externalLinks++;
        }
      } catch {
        // relative or invalid URL counts as internal
        internalLinks++;
      }
    });

    // Word count from body text
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const wordCount = bodyText ? bodyText.split(/\s+/).length : 0;

    // Canonical
    const canonicalUrl = $('link[rel="canonical"]').attr('href') || null;
    const hasCanonical = !!canonicalUrl;

    // Robots meta
    const robotsContent = $('meta[name="robots"]').attr('content') || null;
    const hasRobotsMeta = !!robotsContent;

    // Open Graph
    const ogTitle = $('meta[property="og:title"]').attr('content') || null;
    const ogDescription = $('meta[property="og:description"]').attr('content') || null;
    const ogImage = $('meta[property="og:image"]').attr('content') || null;

    // Twitter Card
    const twitterCard = $('meta[name="twitter:card"]').attr('content') || null;

    // Calculate SEO score and issues
    let seoScore = 0;

    // Has title (10pts)
    if (title) {
      seoScore += 10;
    } else {
      issues.push('Missing page title');
    }

    // Title 30-60 chars (10pts)
    if (titleLength >= 30 && titleLength <= 60) {
      seoScore += 10;
    } else if (title) {
      if (titleLength < 30) {
        issues.push(`Title too short (${titleLength} chars, recommended 30-60)`);
      } else {
        issues.push(`Title too long (${titleLength} chars, recommended 30-60)`);
      }
    }

    // Has meta description (10pts)
    if (metaDescription) {
      seoScore += 10;
    } else {
      issues.push('Missing meta description');
    }

    // Meta description 120-160 chars (10pts)
    if (metaDescLength >= 120 && metaDescLength <= 160) {
      seoScore += 10;
    } else if (metaDescription) {
      if (metaDescLength < 120) {
        issues.push(`Meta description too short (${metaDescLength} chars, recommended 120-160)`);
      } else {
        issues.push(`Meta description too long (${metaDescLength} chars, recommended 120-160)`);
      }
    }

    // Exactly 1 H1 (10pts)
    if (h1Count === 1) {
      seoScore += 10;
    } else if (h1Count === 0) {
      issues.push('Missing H1 tag');
    } else {
      issues.push(`Multiple H1 tags (${h1Count} found)`);
    }

    // All images have alt (10pts)
    if (imgCount === 0 || imgWithoutAlt === 0) {
      seoScore += 10;
    } else {
      issues.push(`${imgWithoutAlt} image(s) missing alt attribute`);
    }

    // Has canonical (5pts)
    if (hasCanonical) {
      seoScore += 5;
    } else {
      issues.push('Missing canonical URL');
    }

    // Has OG title+desc (5pts)
    if (ogTitle && ogDescription) {
      seoScore += 5;
    } else {
      if (!ogTitle) issues.push('Missing Open Graph title');
      if (!ogDescription) issues.push('Missing Open Graph description');
    }

    // Content > 300 words (10pts)
    if (wordCount > 300) {
      seoScore += 10;
    } else {
      issues.push(`Low word count (${wordCount} words, recommended > 300)`);
    }

    // Has internal links (5pts)
    if (internalLinks > 0) {
      seoScore += 5;
    } else {
      issues.push('No internal links found');
    }

    // Load time < 3000ms (5pts)
    if (loadTimeMs < 3000) {
      seoScore += 5;
    } else {
      issues.push(`Slow page load (${loadTimeMs}ms, recommended < 3000ms)`);
    }

    // No robots noindex (10pts)
    if (!robotsContent || !robotsContent.toLowerCase().includes('noindex')) {
      seoScore += 10;
    } else {
      issues.push('Page has noindex robots directive');
    }

    // Extract keywords
    const keywords = this.extractKeywords($, title, metaDescription, bodyText);

    return {
      title,
      titleLength,
      metaDescription,
      metaDescLength,
      h1Count,
      h2Count,
      h3Count,
      imgCount,
      imgWithoutAlt,
      internalLinks,
      externalLinks,
      wordCount,
      hasCanonical,
      canonicalUrl,
      hasRobotsMeta,
      robotsContent,
      ogTitle,
      ogDescription,
      ogImage,
      twitterCard,
      loadTimeMs,
      contentLength,
      seoScore,
      issues,
      keywords,
    };
  }

  private extractKeywords(
    $: cheerio.CheerioAPI,
    title: string | null,
    metaDescription: string | null,
    bodyText: string,
  ): ExtractedKeyword[] {
    const keywords: ExtractedKeyword[] = [];
    const seen = new Set<string>();

    const addKeyword = (word: string, category: ExtractedKeyword['category'], freq = 1) => {
      const clean = word.toLowerCase().replace(/[^a-z0-9\s\-]/g, '').trim();
      if (!clean || clean.length < 3 || STOP_WORDS.has(clean)) return;
      const key = `${clean}:${category}`;
      if (seen.has(key)) return;
      seen.add(key);
      keywords.push({ keyword: clean, category, frequency: freq });
    };

    // 1. Meta keywords tag
    const metaKw = $('meta[name="keywords"]').attr('content');
    if (metaKw) {
      metaKw.split(',').forEach((kw) => addKeyword(kw.trim(), 'meta'));
    }

    // 2. Title keywords
    if (title) {
      // Single words
      this.tokenize(title).forEach((w) => addKeyword(w, 'title'));
      // Full title as long-tail if multi-word
      const titleWords = title.trim().split(/\s+/);
      if (titleWords.length >= 2 && titleWords.length <= 6) {
        addKeyword(title.trim(), 'long_tail');
      }
    }

    // 3. Heading keywords (h1-h3)
    $('h1, h2, h3').each((_i, el) => {
      const text = $(el).text().trim();
      if (!text) return;
      this.tokenize(text).forEach((w) => addKeyword(w, 'heading'));
      // Multi-word headings as long-tail phrases
      const words = text.split(/\s+/);
      if (words.length >= 2 && words.length <= 6) {
        addKeyword(text, 'long_tail');
      }
    });

    // 4. Meta description keywords
    if (metaDescription) {
      this.tokenize(metaDescription).forEach((w) => addKeyword(w, 'title'));
    }

    // 5. Content keywords — top frequency words from body text
    const wordFreq = new Map<string, number>();
    const tokens = this.tokenize(bodyText);
    for (const token of tokens) {
      const clean = token.toLowerCase().replace(/[^a-z0-9\-]/g, '');
      if (!clean || clean.length < 3 || STOP_WORDS.has(clean)) continue;
      wordFreq.set(clean, (wordFreq.get(clean) || 0) + 1);
    }

    // Take top 30 content keywords by frequency (min 2 occurrences)
    const sortedContent = Array.from(wordFreq.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30);

    for (const [word, count] of sortedContent) {
      addKeyword(word, 'content', count);
    }

    // 6. Extract bigrams/trigrams from body as long-tail keywords
    const bigrams = this.extractNgrams(tokens, 2, 3);
    for (const [phrase, count] of bigrams.slice(0, 15)) {
      addKeyword(phrase, 'long_tail', count);
    }

    return keywords;
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s\-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  }

  private extractNgrams(
    tokens: string[],
    minN: number,
    maxN: number,
  ): [string, number][] {
    const ngramFreq = new Map<string, number>();
    const cleanTokens = tokens
      .map((t) => t.toLowerCase().replace(/[^a-z0-9\-]/g, ''))
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

    for (let n = minN; n <= maxN; n++) {
      for (let i = 0; i <= cleanTokens.length - n; i++) {
        const ngram = cleanTokens.slice(i, i + n).join(' ');
        ngramFreq.set(ngram, (ngramFreq.get(ngram) || 0) + 1);
      }
    }

    return Array.from(ngramFreq.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1]);
  }

  private extractMainContent($: cheerio.CheerioAPI): string {
    // Try to find main content area
    const mainSelectors = ['main', 'article', '[role="main"]', '.content', '.main-content', '#content', '#main'];

    for (const selector of mainSelectors) {
      const main = $(selector);
      if (main.length && main.text().trim().length > 100) {
        return this.cleanText(main.text());
      }
    }

    // Fallback to body
    return this.cleanText($('body').text());
  }

  private cleanText(text: string): string {
    return text
      .replace(/\s+/g, ' ')
      .replace(/\n\s*\n/g, '\n')
      .trim();
  }
}
