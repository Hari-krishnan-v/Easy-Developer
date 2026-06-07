import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { prisma } from '@easy-developer/db';
import { CheerioCrawlStrategy } from './strategies/cheerio.strategy';
import { ChunkerService } from '../chunker/chunker.service';
import { EmbeddingService } from '../embedding/embedding.service';

export type CrawlEvent =
  | { type: 'started'; sourceId: string; crawlJobId: string; url: string }
  | { type: 'page_crawled'; sourceId: string; url: string; title: string; pageIndex: number; totalFound: number }
  | { type: 'seo_extracted'; sourceId: string; url: string; seoScore: number }
  | { type: 'page_chunked'; sourceId: string; url: string; chunks: number }
  | { type: 'embedding_start'; sourceId: string; totalChunks: number }
  | { type: 'embedding_done'; sourceId: string }
  | { type: 'completed'; sourceId: string; pages: number; chunks: number }
  | { type: 'error'; sourceId: string; message: string };

@Injectable()
export class CrawlerService {
  private readonly logger = new Logger(CrawlerService.name);

  constructor(
    @InjectQueue('crawl') private readonly crawlQueue: Queue,
    private readonly cheerioStrategy: CheerioCrawlStrategy,
    private readonly chunker: ChunkerService,
    private readonly embedding: EmbeddingService,
  ) {}

  async startCrawl(sourceId: string) {
    const source = await prisma.docSource.findUnique({ where: { id: sourceId } });
    if (!source) throw new Error('Source not found');

    const crawlJob = await prisma.crawlJob.create({
      data: { sourceId, status: 'running', startedAt: new Date() },
    });

    await prisma.docSource.update({
      where: { id: sourceId },
      data: { status: 'crawling' },
    });

    // Add to queue (for background worker processing)
    await this.crawlQueue.add('crawl', {
      sourceId,
      crawlJobId: crawlJob.id,
      url: source.url,
      type: source.type,
      maxPages: source.maxPages,
      maxDepth: source.maxDepth,
    });

    return crawlJob;
  }

  /**
   * Crawl with live progress — yields events as pages are crawled.
   * Used by the SSE endpoint for real-time updates.
   */
  async *crawlWithProgress(sourceId: string): AsyncGenerator<CrawlEvent> {
    const source = await prisma.docSource.findUnique({ where: { id: sourceId } });
    if (!source) {
      yield { type: 'error', sourceId, message: 'Source not found' };
      return;
    }

    const crawlJob = await prisma.crawlJob.create({
      data: { sourceId, status: 'running', startedAt: new Date() },
    });

    await prisma.docSource.update({
      where: { id: sourceId },
      data: { status: 'crawling' },
    });

    yield { type: 'started', sourceId, crawlJobId: crawlJob.id, url: source.url };

    try {
      // Clear old keywords for fresh extraction
      await prisma.seoKeyword.deleteMany({ where: { sourceId } });

      // Crawl pages with per-page callback
      const pages = await this.cheerioStrategy.crawl(source.url, source.maxPages, source.maxDepth);

      let totalChunks = 0;
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];

        yield {
          type: 'page_crawled',
          sourceId,
          url: page.url,
          title: page.title,
          pageIndex: i + 1,
          totalFound: pages.length,
        };

        // Save page
        const docPage = await prisma.docPage.upsert({
          where: { sourceId_url: { sourceId, url: page.url } },
          create: { sourceId, url: page.url, title: page.title, content: page.content },
          update: { title: page.title, content: page.content, crawledAt: new Date() },
        });

        // Save SEO data
        const seo = page.seo;
        await prisma.seoData.upsert({
          where: { sourceId_url: { sourceId, url: page.url } },
          create: {
            sourceId,
            pageId: docPage.id,
            url: page.url,
            title: seo.title,
            titleLength: seo.titleLength,
            metaDescription: seo.metaDescription,
            metaDescLength: seo.metaDescLength,
            h1Count: seo.h1Count,
            h2Count: seo.h2Count,
            h3Count: seo.h3Count,
            imgCount: seo.imgCount,
            imgWithoutAlt: seo.imgWithoutAlt,
            internalLinks: seo.internalLinks,
            externalLinks: seo.externalLinks,
            wordCount: seo.wordCount,
            hasCanonical: seo.hasCanonical,
            canonicalUrl: seo.canonicalUrl,
            hasRobotsMeta: seo.hasRobotsMeta,
            robotsContent: seo.robotsContent,
            ogTitle: seo.ogTitle,
            ogDescription: seo.ogDescription,
            ogImage: seo.ogImage,
            twitterCard: seo.twitterCard,
            loadTimeMs: seo.loadTimeMs,
            contentLength: seo.contentLength,
            seoScore: seo.seoScore,
            issues: JSON.stringify(seo.issues),
          },
          update: {
            pageId: docPage.id,
            title: seo.title,
            titleLength: seo.titleLength,
            metaDescription: seo.metaDescription,
            metaDescLength: seo.metaDescLength,
            h1Count: seo.h1Count,
            h2Count: seo.h2Count,
            h3Count: seo.h3Count,
            imgCount: seo.imgCount,
            imgWithoutAlt: seo.imgWithoutAlt,
            internalLinks: seo.internalLinks,
            externalLinks: seo.externalLinks,
            wordCount: seo.wordCount,
            hasCanonical: seo.hasCanonical,
            canonicalUrl: seo.canonicalUrl,
            hasRobotsMeta: seo.hasRobotsMeta,
            robotsContent: seo.robotsContent,
            ogTitle: seo.ogTitle,
            ogDescription: seo.ogDescription,
            ogImage: seo.ogImage,
            twitterCard: seo.twitterCard,
            loadTimeMs: seo.loadTimeMs,
            contentLength: seo.contentLength,
            seoScore: seo.seoScore,
            issues: JSON.stringify(seo.issues),
          },
        });

        // Aggregate keywords
        for (const kw of seo.keywords) {
          try {
            const existing = await prisma.seoKeyword.findUnique({
              where: { sourceId_keyword_category: { sourceId, keyword: kw.keyword, category: kw.category } },
            });
            if (existing) {
              const existingPages: any[] = Array.isArray(existing.pages) ? existing.pages as any[] : [];
              const alreadyHasPage = existingPages.some((p: any) => p.url === page.url);
              const updatedPages = alreadyHasPage
                ? existingPages
                : [...existingPages, { url: page.url, title: page.title }];
              await prisma.seoKeyword.update({
                where: { id: existing.id },
                data: {
                  frequency: existing.frequency + kw.frequency,
                  pageCount: alreadyHasPage ? existing.pageCount : existing.pageCount + 1,
                  pages: updatedPages as any,
                  relevance: Math.min(1, (existing.frequency + kw.frequency) / (pages.length * 5)),
                },
              });
            } else {
              await prisma.seoKeyword.create({
                data: {
                  sourceId,
                  keyword: kw.keyword,
                  category: kw.category,
                  frequency: kw.frequency,
                  pageCount: 1,
                  pages: [{ url: page.url, title: page.title }],
                  relevance: Math.min(1, kw.frequency / (pages.length * 5)),
                },
              });
            }
          } catch {
            // skip duplicate/constraint errors
          }
        }

        yield { type: 'seo_extracted', sourceId, url: page.url, seoScore: seo.seoScore };

        // Chunk
        const chunks = this.chunker.chunkText(page.content, {
          maxTokens: 512,
          overlap: 50,
          title: page.title,
        });

        await prisma.docChunk.deleteMany({ where: { pageId: docPage.id } });

        for (let j = 0; j < chunks.length; j++) {
          await prisma.docChunk.create({
            data: {
              pageId: docPage.id,
              sourceId,
              content: chunks[j].content,
              title: chunks[j].title,
              pageUrl: page.url,
              chunkIndex: j,
              tokenCount: chunks[j].tokenCount,
            },
          });
        }

        totalChunks += chunks.length;

        yield { type: 'page_chunked', sourceId, url: page.url, chunks: chunks.length };
      }

      // Embeddings
      yield { type: 'embedding_start', sourceId, totalChunks };

      try {
        await this.embedding.embedSourceChunks(sourceId);
      } catch (e) {
        this.logger.warn(`Embedding skipped (Ollama not available): ${(e as Error).message}`);
      }

      yield { type: 'embedding_done', sourceId };

      // Finalize
      await prisma.crawlJob.update({
        where: { id: crawlJob.id },
        data: { status: 'completed', pagesFound: pages.length, pagesCrawled: pages.length, completedAt: new Date() },
      });

      const pageCount = await prisma.docPage.count({ where: { sourceId } });
      const chunkCount = await prisma.docChunk.count({ where: { sourceId } });
      await prisma.docSource.update({
        where: { id: sourceId },
        data: { status: 'completed', pageCount, chunkCount, lastCrawledAt: new Date() },
      });

      yield { type: 'completed', sourceId, pages: pageCount, chunks: chunkCount };
      this.logger.log(`Crawl completed for source ${sourceId}: ${pages.length} pages, ${chunkCount} chunks`);
    } catch (error) {
      this.logger.error(`Crawl failed for source ${sourceId}`, (error as Error).stack);

      await prisma.crawlJob.update({
        where: { id: crawlJob.id },
        data: { status: 'failed', errorMessage: (error as Error).message, completedAt: new Date() },
      });

      await prisma.docSource.update({
        where: { id: sourceId },
        data: { status: 'failed', errorMessage: (error as Error).message },
      });

      yield { type: 'error', sourceId, message: (error as Error).message };
    }
  }

  /** Queue-based processing (used by BullMQ worker) */
  async processCrawl(data: {
    sourceId: string;
    crawlJobId: string;
    url: string;
    type: string;
    maxPages: number;
    maxDepth: number;
  }) {
    // Consume the generator to completion (no SSE listener)
    for await (const _event of this.crawlWithProgress(data.sourceId)) {
      // Events logged by the generator
    }
  }
}
