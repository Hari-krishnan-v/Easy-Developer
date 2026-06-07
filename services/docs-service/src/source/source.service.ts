import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@easy-developer/db';

@Injectable()
export class SourceService {
  async create(userId: string, data: { name: string; url: string; type: string; maxPages?: number; maxDepth?: number }) {
    return prisma.docSource.create({
      data: {
        userId,
        name: data.name,
        url: data.url,
        type: data.type,
        maxPages: data.maxPages || 100,
        maxDepth: data.maxDepth || 3,
      },
    });
  }

  async findById(id: string) {
    const source = await prisma.docSource.findUnique({
      where: { id },
      include: { _count: { select: { pages: true } } },
    });
    if (!source) throw new NotFoundException('Source not found');
    return source;
  }

  async findByUser(userId: string) {
    return prisma.docSource.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { pages: true } } },
    });
  }

  async delete(id: string) {
    await prisma.docSource.delete({ where: { id } });
  }

  async updateStatus(id: string, status: string, errorMessage?: string) {
    return prisma.docSource.update({
      where: { id },
      data: { status, errorMessage },
    });
  }

  async updateCounts(id: string) {
    const [pageCount, chunkCount] = await Promise.all([
      prisma.docPage.count({ where: { sourceId: id } }),
      prisma.docChunk.count({ where: { sourceId: id } }),
    ]);

    return prisma.docSource.update({
      where: { id },
      data: { pageCount, chunkCount, lastCrawledAt: new Date() },
    });
  }

  async getPages(sourceId: string) {
    return prisma.docPage.findMany({
      where: { sourceId },
      orderBy: { crawledAt: 'asc' },
      select: {
        id: true,
        url: true,
        title: true,
        crawledAt: true,
        _count: { select: { chunks: true } },
      },
    });
  }

  async getPage(pageId: string) {
    const page = await prisma.docPage.findUnique({
      where: { id: pageId },
      include: {
        chunks: {
          orderBy: { chunkIndex: 'asc' },
          select: {
            id: true,
            content: true,
            chunkIndex: true,
            tokenCount: true,
          },
        },
      },
    });
    if (!page) throw new NotFoundException('Page not found');
    return page;
  }

  async getChunks(sourceId: string, limit = 50, offset = 0) {
    const [chunks, total] = await Promise.all([
      prisma.docChunk.findMany({
        where: { sourceId },
        orderBy: { chunkIndex: 'asc' },
        take: limit,
        skip: offset,
        select: {
          id: true,
          content: true,
          title: true,
          pageUrl: true,
          chunkIndex: true,
          tokenCount: true,
        },
      }),
      prisma.docChunk.count({ where: { sourceId } }),
    ]);
    return { chunks, total };
  }

  async getSeoData(sourceId: string) {
    return prisma.seoData.findMany({
      where: { sourceId },
      orderBy: { seoScore: 'asc' },
    });
  }

  async getSeoSummary(sourceId: string) {
    const seoRows = await prisma.seoData.findMany({
      where: { sourceId },
      orderBy: { seoScore: 'asc' },
    });

    const emptyMetrics = {
      pagesWithTitle: 0,
      pagesWithMetaDesc: 0,
      pagesWithCanonical: 0,
      pagesWithOg: 0,
      avgWordCount: 0,
      avgLoadTime: 0,
      totalImages: 0,
      imagesWithoutAlt: 0,
    };

    if (seoRows.length === 0) {
      return {
        totalPages: 0,
        avgScore: 0,
        scoreDistribution: { excellent: 0, good: 0, fair: 0, poor: 0 },
        commonIssues: [],
        bestPages: [],
        worstPages: [],
        metrics: emptyMetrics,
      };
    }

    const totalScore = seoRows.reduce((sum, r) => sum + r.seoScore, 0);
    const avgScore = Math.round(totalScore / seoRows.length);

    // Score distribution
    const scoreDistribution = { excellent: 0, good: 0, fair: 0, poor: 0 };
    for (const row of seoRows) {
      if (row.seoScore >= 80) scoreDistribution.excellent++;
      else if (row.seoScore >= 60) scoreDistribution.good++;
      else if (row.seoScore >= 40) scoreDistribution.fair++;
      else scoreDistribution.poor++;
    }

    // Common issues
    const issueCounts = new Map<string, number>();
    for (const row of seoRows) {
      if (!row.issues) continue;
      try {
        const issues: string[] = JSON.parse(row.issues);
        for (const issue of issues) {
          // Normalize issue text by removing specific numbers for grouping
          const normalized = issue
            .replace(/\d+/g, 'N')
            .replace(/\(N chars.*?\)/, '(length issue)')
            .replace(/\(N words.*?\)/, '(word count issue)')
            .replace(/\(Nms.*?\)/, '(speed issue)');
          issueCounts.set(normalized, (issueCounts.get(normalized) || 0) + 1);
        }
      } catch {
        // skip invalid JSON
      }
    }

    const commonIssues = Array.from(issueCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([issue, count]) => ({ issue, count, percentage: Math.round((count / seoRows.length) * 100) }));

    // Best and worst pages
    const sorted = [...seoRows].sort((a, b) => b.seoScore - a.seoScore);
    const bestPages = sorted.slice(0, 5).map((r) => ({
      url: r.url,
      title: r.title,
      seoScore: r.seoScore,
    }));
    const worstPages = sorted.slice(-5).reverse().map((r) => ({
      url: r.url,
      title: r.title,
      seoScore: r.seoScore,
      issues: r.issues ? JSON.parse(r.issues) : [],
    }));

    // Aggregate metrics
    const metrics = {
      pagesWithTitle: seoRows.filter((r) => r.title).length,
      pagesWithMetaDesc: seoRows.filter((r) => r.metaDescription).length,
      pagesWithCanonical: seoRows.filter((r) => r.hasCanonical).length,
      pagesWithOg: seoRows.filter((r) => r.ogTitle && r.ogDescription).length,
      avgWordCount: Math.round(seoRows.reduce((s, r) => s + r.wordCount, 0) / seoRows.length),
      avgLoadTime: Math.round(seoRows.reduce((s, r) => s + r.loadTimeMs, 0) / seoRows.length),
      totalImages: seoRows.reduce((s, r) => s + r.imgCount, 0),
      imagesWithoutAlt: seoRows.reduce((s, r) => s + r.imgWithoutAlt, 0),
    };

    return {
      totalPages: seoRows.length,
      avgScore,
      scoreDistribution,
      commonIssues,
      bestPages,
      worstPages,
      metrics,
    };
  }

  async getKeywords(sourceId: string, category?: string) {
    const where: any = { sourceId };
    if (category && category !== 'all') {
      where.category = category;
    }

    const keywords = await prisma.seoKeyword.findMany({
      where,
      orderBy: [{ frequency: 'desc' }, { pageCount: 'desc' }],
    });

    // Group by category
    const categories: Record<string, any[]> = {};
    for (const kw of keywords) {
      if (!categories[kw.category]) {
        categories[kw.category] = [];
      }
      categories[kw.category].push({
        id: kw.id,
        keyword: kw.keyword,
        category: kw.category,
        frequency: kw.frequency,
        pageCount: kw.pageCount,
        pages: kw.pages,
        relevance: kw.relevance,
      });
    }

    // Category summary
    const categoryStats = Object.entries(categories).map(([cat, kws]) => ({
      category: cat,
      count: kws.length,
      topKeywords: kws.slice(0, 5).map((k) => k.keyword),
    }));

    return {
      total: keywords.length,
      categories,
      categoryStats,
      allKeywords: keywords.map((kw) => ({
        id: kw.id,
        keyword: kw.keyword,
        category: kw.category,
        frequency: kw.frequency,
        pageCount: kw.pageCount,
        pages: kw.pages,
        relevance: kw.relevance,
      })),
    };
  }

  async getSourceSummary(sourceId: string) {
    const source = await this.findById(sourceId);
    const pages = await prisma.docPage.findMany({
      where: { sourceId },
      select: { title: true, url: true, content: true },
      orderBy: { crawledAt: 'asc' },
    });

    // Build a table of contents and content overview
    const tableOfContents = pages.map((p, i) => ({
      index: i + 1,
      title: p.title || 'Untitled',
      url: p.url,
      contentLength: p.content.length,
      preview: p.content.substring(0, 300).replace(/\s+/g, ' ').trim(),
    }));

    // Extract key topics from page titles
    const topics = pages
      .map((p) => p.title)
      .filter(Boolean)
      .slice(0, 50);

    // Total content stats
    const totalChars = pages.reduce((sum, p) => sum + p.content.length, 0);
    const totalWords = pages.reduce((sum, p) => sum + p.content.split(/\s+/).length, 0);
    const avgPageLength = pages.length > 0 ? Math.round(totalChars / pages.length) : 0;

    return {
      source: {
        name: source.name,
        url: source.url,
        status: source.status,
        pageCount: source.pageCount,
        chunkCount: source.chunkCount,
        lastCrawledAt: source.lastCrawledAt,
      },
      stats: {
        totalPages: pages.length,
        totalCharacters: totalChars,
        totalWords,
        avgPageLength,
      },
      topics,
      tableOfContents,
    };
  }
}
