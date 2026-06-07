import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import PDFDocument from 'pdfkit';

/* ─── Fix suggestion map ──────────────────────────────────────── */

const ISSUE_FIXES: Record<string, { fix: string; priority: 'critical' | 'high' | 'medium' | 'low' }> = {
  'Missing page title': {
    fix: 'Add a <title> tag inside <head>. Use 30-60 characters describing the page content with primary keyword.',
    priority: 'critical',
  },
  'Title too short': {
    fix: 'Expand the title to 30-60 characters. Include your primary keyword and a compelling description.',
    priority: 'medium',
  },
  'Title too long': {
    fix: 'Shorten the title to 60 characters max. Search engines truncate longer titles in results.',
    priority: 'medium',
  },
  'Missing meta description': {
    fix: 'Add <meta name="description" content="..."> with 120-160 characters summarizing the page. Include target keywords naturally.',
    priority: 'critical',
  },
  'Meta description too short': {
    fix: 'Expand the meta description to 120-160 characters. Include a call-to-action and target keywords.',
    priority: 'medium',
  },
  'Meta description too long': {
    fix: 'Shorten to 160 characters max. Google truncates longer descriptions in search results.',
    priority: 'low',
  },
  'Missing H1 tag': {
    fix: 'Add exactly one <h1> tag per page containing the primary keyword. This is the main heading search engines use.',
    priority: 'critical',
  },
  'Multiple H1 tags': {
    fix: 'Use only one <h1> per page. Convert extra H1s to <h2> or <h3> tags for proper heading hierarchy.',
    priority: 'high',
  },
  'image(s) missing alt attribute': {
    fix: 'Add descriptive alt="" attributes to all images. Include keywords where natural. This helps accessibility and image SEO.',
    priority: 'high',
  },
  'Missing canonical URL': {
    fix: 'Add <link rel="canonical" href="..."> pointing to the preferred URL. Prevents duplicate content issues.',
    priority: 'high',
  },
  'Missing Open Graph title': {
    fix: 'Add <meta property="og:title" content="..."> for better social media sharing previews.',
    priority: 'medium',
  },
  'Missing Open Graph description': {
    fix: 'Add <meta property="og:description" content="..."> for social media preview text.',
    priority: 'medium',
  },
  'Low word count': {
    fix: 'Add more quality content (aim for 300+ words). Thin pages rank poorly. Consider adding FAQs, examples, or detailed explanations.',
    priority: 'high',
  },
  'No internal links found': {
    fix: 'Add internal links to related pages on your site. This helps search engines discover content and distributes page authority.',
    priority: 'medium',
  },
  'Slow page load': {
    fix: 'Optimize images (compress, use WebP), minify CSS/JS, enable caching, use a CDN, and reduce server response time.',
    priority: 'high',
  },
  'Page has noindex robots directive': {
    fix: 'Remove noindex from the robots meta tag if you want this page indexed. Only use noindex for pages that should be hidden from search.',
    priority: 'critical',
  },
};

function matchIssueFix(issue: string): { fix: string; priority: string } | null {
  for (const [pattern, data] of Object.entries(ISSUE_FIXES)) {
    if (issue.toLowerCase().includes(pattern.toLowerCase())) return data;
  }
  return null;
}

/* ─── SEO checklist items ─────────────────────────────────────── */

interface ChecklistItem {
  item: string;
  status: 'pass' | 'fail' | 'warn';
  details: string;
}

function buildChecklist(row: any): ChecklistItem[] {
  const items: ChecklistItem[] = [];

  items.push({
    item: 'Page Title',
    status: row.title && row.titleLength >= 30 && row.titleLength <= 60 ? 'pass' : row.title ? 'warn' : 'fail',
    details: row.title ? `"${row.title}" (${row.titleLength} chars)` : 'Missing',
  });

  items.push({
    item: 'Meta Description',
    status: row.metaDescription && row.metaDescLength >= 120 && row.metaDescLength <= 160 ? 'pass' : row.metaDescription ? 'warn' : 'fail',
    details: row.metaDescription ? `${row.metaDescLength} chars` : 'Missing',
  });

  items.push({
    item: 'H1 Tag',
    status: row.h1Count === 1 ? 'pass' : 'fail',
    details: row.h1Count === 0 ? 'Missing' : row.h1Count === 1 ? 'Present' : `${row.h1Count} found (should be 1)`,
  });

  items.push({
    item: 'Image Alt Text',
    status: row.imgCount === 0 || row.imgWithoutAlt === 0 ? 'pass' : 'fail',
    details: row.imgCount === 0 ? 'No images' : `${row.imgWithoutAlt}/${row.imgCount} missing alt`,
  });

  items.push({
    item: 'Canonical URL',
    status: row.hasCanonical ? 'pass' : 'fail',
    details: row.canonicalUrl || 'Missing',
  });

  items.push({
    item: 'Open Graph Tags',
    status: row.ogTitle && row.ogDescription ? 'pass' : !row.ogTitle && !row.ogDescription ? 'fail' : 'warn',
    details: [row.ogTitle ? 'og:title' : null, row.ogDescription ? 'og:description' : null, row.ogImage ? 'og:image' : null].filter(Boolean).join(', ') || 'Missing',
  });

  items.push({
    item: 'Content Length',
    status: row.wordCount >= 300 ? 'pass' : row.wordCount >= 100 ? 'warn' : 'fail',
    details: `${row.wordCount} words`,
  });

  items.push({
    item: 'Internal Links',
    status: row.internalLinks > 0 ? 'pass' : 'fail',
    details: `${row.internalLinks} internal, ${row.externalLinks} external`,
  });

  items.push({
    item: 'Page Speed',
    status: row.loadTimeMs < 1000 ? 'pass' : row.loadTimeMs < 3000 ? 'warn' : 'fail',
    details: `${row.loadTimeMs}ms`,
  });

  items.push({
    item: 'Robots Directive',
    status: !row.robotsContent || !row.robotsContent.toLowerCase().includes('noindex') ? 'pass' : 'fail',
    details: row.robotsContent || 'No directive (indexable)',
  });

  return items;
}

function getScoreToFullRanking(row: any): string[] {
  const missing: string[] = [];
  if (!row.title) missing.push('Add a page title (30-60 chars)');
  else if (row.titleLength < 30 || row.titleLength > 60) missing.push('Adjust title length to 30-60 characters');
  if (!row.metaDescription) missing.push('Add a meta description (120-160 chars)');
  else if (row.metaDescLength < 120 || row.metaDescLength > 160) missing.push('Adjust meta description to 120-160 characters');
  if (row.h1Count !== 1) missing.push(row.h1Count === 0 ? 'Add exactly one H1 tag' : 'Remove extra H1 tags (keep only one)');
  if (row.imgWithoutAlt > 0) missing.push(`Add alt text to ${row.imgWithoutAlt} image(s)`);
  if (!row.hasCanonical) missing.push('Add a canonical URL tag');
  if (!row.ogTitle || !row.ogDescription) missing.push('Add Open Graph title and description');
  if (row.wordCount < 300) missing.push(`Add ${300 - row.wordCount} more words of content`);
  if (row.internalLinks === 0) missing.push('Add internal links to related pages');
  if (row.loadTimeMs >= 3000) missing.push('Optimize page load speed (target < 3000ms)');
  if (row.robotsContent?.toLowerCase().includes('noindex')) missing.push('Remove noindex directive');
  return missing;
}

/* ─── Main Service ────────────────────────────────────────────── */

@Injectable()
export class DocReportService {
  private readonly logger = new Logger(DocReportService.name);

  /** Generate structured report data for preview */
  async generateReportData(sourceId: string) {
    const source = await prisma.docSource.findUnique({ where: { id: sourceId } });
    if (!source) throw new NotFoundException('Source not found');

    const [pages, seoRows, keywords] = await Promise.all([
      prisma.docPage.findMany({
        where: { sourceId },
        orderBy: { crawledAt: 'asc' },
        select: { url: true, title: true, content: true },
      }),
      prisma.seoData.findMany({ where: { sourceId }, orderBy: { seoScore: 'desc' } }),
      prisma.seoKeyword.findMany({ where: { sourceId }, orderBy: [{ frequency: 'desc' }] }),
    ]);

    const avgScore = seoRows.length > 0 ? Math.round(seoRows.reduce((s, r) => s + r.seoScore, 0) / seoRows.length) : 0;
    const totalWords = pages.reduce((s, p) => s + p.content.split(/\s+/).length, 0);
    const avgLoadTime = seoRows.length > 0 ? Math.round(seoRows.reduce((s, r) => s + r.loadTimeMs, 0) / seoRows.length) : 0;

    // Documentation summary
    const docSummary = {
      totalPages: pages.length,
      totalWords,
      avgWordsPerPage: pages.length > 0 ? Math.round(totalWords / pages.length) : 0,
      topics: pages.map((p) => p.title).filter(Boolean).slice(0, 30),
      contentPreview: pages.slice(0, 5).map((p) => ({
        title: p.title || 'Untitled',
        url: p.url,
        preview: p.content.substring(0, 200).replace(/\s+/g, ' ').trim(),
        wordCount: p.content.split(/\s+/).length,
      })),
    };

    // Detailed issues with page, fix, priority
    const detailedIssues: any[] = [];
    const issuesByType = new Map<string, { count: number; pages: string[]; fix: string; priority: string }>();

    for (const row of seoRows) {
      try {
        const issues: string[] = row.issues ? JSON.parse(row.issues) : [];
        for (const issue of issues) {
          const normalized = issue.replace(/\(\d+ chars.*?\)/, '').replace(/\(\d+ words.*?\)/, '').replace(/\(\d+ms.*?\)/, '').trim();
          const fixData = matchIssueFix(issue);
          const existing = issuesByType.get(normalized);
          if (existing) {
            existing.count++;
            if (existing.pages.length < 5) existing.pages.push(row.url);
          } else {
            issuesByType.set(normalized, {
              count: 1,
              pages: [row.url],
              fix: fixData?.fix || 'Review and fix this SEO element according to best practices.',
              priority: fixData?.priority || 'medium',
            });
          }

          detailedIssues.push({
            issue,
            page: row.url,
            pageTitle: row.title || 'Untitled',
            pageScore: row.seoScore,
            fix: fixData?.fix || '',
            priority: fixData?.priority || 'medium',
          });
        }
      } catch { /* skip */ }
    }

    const commonIssuesDetailed = Array.from(issuesByType.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 15)
      .map(([issue, data]) => ({
        issue,
        count: data.count,
        percentage: seoRows.length > 0 ? Math.round((data.count / seoRows.length) * 100) : 0,
        affectedPages: data.pages,
        fix: data.fix,
        priority: data.priority,
      }));

    // Per-page checklists and missing items
    const pageAnalysis = seoRows.slice(0, 30).map((row) => ({
      url: row.url,
      title: row.title || 'Untitled',
      score: row.seoScore,
      checklist: buildChecklist(row),
      missingForFullScore: getScoreToFullRanking(row),
      metrics: {
        titleLength: row.titleLength,
        metaDescLength: row.metaDescLength,
        h1Count: row.h1Count,
        h2Count: row.h2Count,
        h3Count: row.h3Count,
        wordCount: row.wordCount,
        imgCount: row.imgCount,
        imgWithoutAlt: row.imgWithoutAlt,
        internalLinks: row.internalLinks,
        externalLinks: row.externalLinks,
        loadTimeMs: row.loadTimeMs,
        hasCanonical: row.hasCanonical,
        ogTitle: row.ogTitle,
        ogDescription: row.ogDescription,
      },
    }));

    // Suggested keywords (from extracted keywords + gap analysis)
    const kwCategories = new Map<string, any[]>();
    for (const kw of keywords) {
      const list = kwCategories.get(kw.category) || [];
      list.push(kw);
      kwCategories.set(kw.category, list);
    }

    const suggestedKeywords = {
      primary: (kwCategories.get('title') || []).slice(0, 10).map((k) => k.keyword),
      secondary: (kwCategories.get('heading') || []).slice(0, 15).map((k) => k.keyword),
      longTail: (kwCategories.get('long_tail') || []).slice(0, 15).map((k) => k.keyword),
      contentGaps: this.findContentGaps(seoRows, keywords),
    };

    // Score distribution
    const distribution = {
      excellent: seoRows.filter((r) => r.seoScore >= 80).length,
      good: seoRows.filter((r) => r.seoScore >= 60 && r.seoScore < 80).length,
      fair: seoRows.filter((r) => r.seoScore >= 40 && r.seoScore < 60).length,
      poor: seoRows.filter((r) => r.seoScore < 40).length,
    };

    const grade = avgScore >= 80 ? 'A' : avgScore >= 60 ? 'B' : avgScore >= 40 ? 'C' : 'D';
    const gradeLabel = avgScore >= 80 ? 'Excellent' : avgScore >= 60 ? 'Good' : avgScore >= 40 ? 'Needs Work' : 'Poor';

    return {
      source: { name: source.name, url: source.url, crawledAt: source.lastCrawledAt },
      summary: {
        avgScore,
        grade,
        gradeLabel,
        totalPages: seoRows.length,
        totalWords,
        avgLoadTime,
        distribution,
        pagesWithTitle: seoRows.filter((r) => r.title).length,
        pagesWithMetaDesc: seoRows.filter((r) => r.metaDescription).length,
        pagesWithCanonical: seoRows.filter((r) => r.hasCanonical).length,
        pagesWithOg: seoRows.filter((r) => r.ogTitle).length,
        totalImages: seoRows.reduce((s, r) => s + r.imgCount, 0),
        imagesWithoutAlt: seoRows.reduce((s, r) => s + r.imgWithoutAlt, 0),
      },
      docSummary,
      commonIssues: commonIssuesDetailed,
      pageAnalysis,
      suggestedKeywords,
      bestPages: [...seoRows].sort((a, b) => b.seoScore - a.seoScore).slice(0, 5).map((r) => ({ url: r.url, title: r.title, score: r.seoScore })),
      worstPages: [...seoRows].sort((a, b) => a.seoScore - b.seoScore).slice(0, 5).map((r) => ({
        url: r.url,
        title: r.title,
        score: r.seoScore,
        issues: r.issues ? JSON.parse(r.issues) : [],
        missingItems: getScoreToFullRanking(r),
      })),
    };
  }

  private findContentGaps(seoRows: any[], keywords: any[]): string[] {
    const gaps: string[] = [];
    const noMeta = seoRows.filter((r) => !r.metaDescription).length;
    const noCanonical = seoRows.filter((r) => !r.hasCanonical).length;
    const noOg = seoRows.filter((r) => !r.ogTitle).length;
    const thin = seoRows.filter((r) => r.wordCount < 300).length;

    if (noMeta > 0) gaps.push(`${noMeta} pages lack meta descriptions — add keyword-rich summaries`);
    if (thin > 0) gaps.push(`${thin} pages have thin content (<300 words) — expand with FAQs, examples, guides`);
    if (noOg > 0) gaps.push(`${noOg} pages missing Open Graph tags — poor social sharing`);
    if (noCanonical > 0) gaps.push(`${noCanonical} pages without canonical URLs — risk of duplicate content`);
    if (keywords.length < 20) gaps.push('Low keyword diversity — consider adding varied topic coverage');
    return gaps;
  }

  /* ─── PDF Generation ────────────────────────────────────────── */

  async generateCrawlReport(sourceId: string): Promise<Buffer> {
    const data = await this.generateReportData(sourceId);
    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));

    const ACCENT = '#2563eb';
    const DARK = '#111827';
    const GRAY = '#6b7280';
    const LIGHT_GRAY = '#e5e7eb';
    const RED = '#dc2626';
    const GREEN = '#16a34a';
    const AMBER = '#d97706';
    const PAGE_W = 495;

    // ═══════════ TITLE PAGE ═══════════
    doc.rect(0, 0, 595, 842).fill('#f8fafc');
    doc.rect(0, 0, 595, 8).fill(ACCENT);
    doc.rect(0, 834, 595, 8).fill(ACCENT);

    doc.moveDown(8);
    doc.fontSize(32).fillColor(DARK).font('Helvetica-Bold').text('SEO & Documentation', { align: 'center' });
    doc.fontSize(32).text('Analysis Report', { align: 'center' });
    doc.moveDown(1.5);

    // Score circle indicator
    doc.fontSize(64).fillColor(data.summary.avgScore >= 60 ? GREEN : data.summary.avgScore >= 40 ? AMBER : RED)
      .text(`${data.summary.avgScore}`, { align: 'center' });
    doc.fontSize(14).fillColor(GRAY).text(`out of 100  |  Grade: ${data.summary.grade}`, { align: 'center' });

    doc.moveDown(2);
    doc.fontSize(18).fillColor(DARK).font('Helvetica-Bold').text(data.source.name, { align: 'center' }).font('Helvetica');
    doc.fontSize(11).fillColor(ACCENT).text(data.source.url, { align: 'center', link: data.source.url });
    doc.moveDown(1);
    doc.fontSize(10).fillColor(GRAY).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.text(`${data.summary.totalPages} pages analyzed  |  ${data.summary.totalWords.toLocaleString()} words  |  ${data.suggestedKeywords.primary.length + data.suggestedKeywords.secondary.length} keywords`, { align: 'center' });

    // ═══════════ TABLE OF CONTENTS ═══════════
    doc.addPage();
    this.heading(doc, 'Table of Contents', DARK, ACCENT);
    const toc = [
      '1.  Executive Summary',
      '2.  Documentation Overview',
      '3.  SEO Score Distribution',
      '4.  Common Issues & How to Fix',
      '5.  Page-by-Page Analysis & Checklists',
      '6.  Missing Items for Full Ranking',
      '7.  Suggested Keywords Strategy',
      '8.  Top Performing Pages',
      '9.  Pages Needing Improvement',
    ];
    doc.moveDown(0.5);
    for (const item of toc) {
      doc.fontSize(12).fillColor(DARK).text(item);
      doc.moveDown(0.5);
    }

    // ═══════════ 1. EXECUTIVE SUMMARY ═══════════
    doc.addPage();
    this.heading(doc, '1. Executive Summary', DARK, ACCENT);

    // Metrics grid
    const metrics = [
      ['Average SEO Score', `${data.summary.avgScore}/100`, data.summary.avgScore >= 60 ? GREEN : RED],
      ['Total Pages', `${data.summary.totalPages}`, DARK],
      ['Total Words', data.summary.totalWords.toLocaleString(), DARK],
      ['Avg Load Time', `${data.summary.avgLoadTime}ms`, data.summary.avgLoadTime < 3000 ? GREEN : RED],
      ['Meta Descriptions', `${data.summary.pagesWithMetaDesc}/${data.summary.totalPages}`, data.summary.pagesWithMetaDesc === data.summary.totalPages ? GREEN : AMBER],
      ['Canonical URLs', `${data.summary.pagesWithCanonical}/${data.summary.totalPages}`, data.summary.pagesWithCanonical === data.summary.totalPages ? GREEN : AMBER],
      ['Open Graph Tags', `${data.summary.pagesWithOg}/${data.summary.totalPages}`, DARK],
      ['Images w/o Alt', `${data.summary.imagesWithoutAlt}/${data.summary.totalImages}`, data.summary.imagesWithoutAlt === 0 ? GREEN : RED],
    ];

    for (let i = 0; i < metrics.length; i += 2) {
      const y = doc.y;
      doc.fontSize(9).fillColor(GRAY).text(metrics[i][0], 50, y);
      doc.fontSize(13).fillColor(metrics[i][2] as string).font('Helvetica-Bold').text(metrics[i][1] as string, 50, y + 13).font('Helvetica');

      if (metrics[i + 1]) {
        doc.fontSize(9).fillColor(GRAY).text(metrics[i + 1][0], 300, y);
        doc.fontSize(13).fillColor(metrics[i + 1][2] as string).font('Helvetica-Bold').text(metrics[i + 1][1] as string, 300, y + 13).font('Helvetica');
      }
      doc.y = y + 35;
    }

    // Grade box
    doc.moveDown(1);
    const gradeY = doc.y;
    const gradeColor = data.summary.avgScore >= 80 ? GREEN : data.summary.avgScore >= 60 ? ACCENT : data.summary.avgScore >= 40 ? AMBER : RED;
    doc.roundedRect(50, gradeY, PAGE_W, 50, 8).fill('#f0f9ff');
    doc.fontSize(16).fillColor(gradeColor).font('Helvetica-Bold')
      .text(`Overall Grade: ${data.summary.grade} — ${data.summary.gradeLabel}`, 70, gradeY + 16).font('Helvetica');
    doc.y = gradeY + 65;

    // ═══════════ 2. DOCUMENTATION OVERVIEW ═══════════
    doc.addPage();
    this.heading(doc, '2. Documentation Overview', DARK, ACCENT);

    doc.fontSize(10).fillColor(DARK);
    doc.font('Helvetica-Bold').text(`Total Pages: `, { continued: true }).font('Helvetica').text(`${data.docSummary.totalPages}`);
    doc.font('Helvetica-Bold').text(`Total Words: `, { continued: true }).font('Helvetica').text(`${data.docSummary.totalWords.toLocaleString()}`);
    doc.font('Helvetica-Bold').text(`Avg Words/Page: `, { continued: true }).font('Helvetica').text(`${data.docSummary.avgWordsPerPage}`);
    doc.moveDown(1);

    // Topics
    if (data.docSummary.topics.length > 0) {
      this.subHeading(doc, 'Topics Covered', DARK);
      doc.fontSize(9).fillColor(GRAY);
      for (let i = 0; i < Math.min(data.docSummary.topics.length, 20); i++) {
        doc.text(`  ${i + 1}. ${data.docSummary.topics[i]}`);
      }
      doc.moveDown(1);
    }

    // Content previews
    if (data.docSummary.contentPreview.length > 0) {
      this.subHeading(doc, 'Content Preview', DARK);
      for (const p of data.docSummary.contentPreview) {
        this.checkPageBreak(doc, 60);
        doc.fontSize(10).fillColor(DARK).font('Helvetica-Bold').text(p.title).font('Helvetica');
        doc.fontSize(8).fillColor(ACCENT).text(p.url);
        doc.fontSize(8).fillColor(GRAY).text(`${p.preview}...`, { width: PAGE_W });
        doc.fontSize(8).fillColor(GRAY).text(`${p.wordCount} words`);
        doc.moveDown(0.6);
      }
    }

    // ═══════════ 3. SCORE DISTRIBUTION ═══════════
    doc.addPage();
    this.heading(doc, '3. SEO Score Distribution', DARK, ACCENT);

    const distItems = [
      { label: 'Excellent (80-100)', count: data.summary.distribution.excellent, color: GREEN },
      { label: 'Good (60-79)', count: data.summary.distribution.good, color: ACCENT },
      { label: 'Fair (40-59)', count: data.summary.distribution.fair, color: AMBER },
      { label: 'Poor (0-39)', count: data.summary.distribution.poor, color: RED },
    ];

    for (const item of distItems) {
      const pct = data.summary.totalPages > 0 ? Math.round((item.count / data.summary.totalPages) * 100) : 0;
      const barW = Math.max(8, (pct / 100) * 380);

      doc.fontSize(10).fillColor(DARK).text(`${item.label}:  ${item.count} pages (${pct}%)`);
      doc.moveDown(0.2);

      const y = doc.y;
      doc.roundedRect(50, y, 380, 16, 4).fill(LIGHT_GRAY);
      doc.roundedRect(50, y, barW, 16, 4).fill(item.color);
      doc.moveDown(1.2);
    }

    // ═══════════ 4. COMMON ISSUES & FIXES ═══════════
    doc.addPage();
    this.heading(doc, '4. Common Issues & How to Fix', DARK, ACCENT);

    for (const issue of data.commonIssues) {
      this.checkPageBreak(doc, 90);

      // Priority badge
      const pColor = issue.priority === 'critical' ? RED : issue.priority === 'high' ? AMBER : ACCENT;
      doc.fontSize(10).fillColor(pColor).font('Helvetica-Bold')
        .text(`[${(issue.priority as string).toUpperCase()}]  ${issue.issue}`).font('Helvetica');

      doc.fontSize(9).fillColor(GRAY)
        .text(`Affects ${issue.count} pages (${issue.percentage}%)  —  ${issue.affectedPages.slice(0, 3).join(', ')}${issue.affectedPages.length > 3 ? ` +${issue.affectedPages.length - 3} more` : ''}`);

      doc.moveDown(0.2);
      doc.fontSize(9).fillColor(GREEN).font('Helvetica-Bold').text('Fix: ', { continued: true }).font('Helvetica').fillColor(DARK).text(issue.fix, { width: PAGE_W });

      doc.moveDown(0.3);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor(LIGHT_GRAY).stroke();
      doc.moveDown(0.5);
    }

    // ═══════════ 5. PAGE-BY-PAGE ANALYSIS ═══════════
    doc.addPage();
    this.heading(doc, '5. Page-by-Page Analysis', DARK, ACCENT);

    for (const page of data.pageAnalysis.slice(0, 20)) {
      this.checkPageBreak(doc, 120);

      // Page header
      const scoreColor = page.score >= 80 ? GREEN : page.score >= 60 ? ACCENT : page.score >= 40 ? AMBER : RED;
      doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
        .text(page.title, { continued: true })
        .fillColor(scoreColor).text(`  ${page.score}/100`).font('Helvetica');
      doc.fontSize(8).fillColor(ACCENT).text(page.url);

      // Checklist
      for (const item of page.checklist) {
        const icon = item.status === 'pass' ? 'PASS' : item.status === 'warn' ? 'WARN' : 'FAIL';
        const iColor = item.status === 'pass' ? GREEN : item.status === 'warn' ? AMBER : RED;
        doc.fontSize(8).fillColor(iColor).text(`  [${icon}] `, { continued: true })
          .fillColor(DARK).text(`${item.item}: `, { continued: true })
          .fillColor(GRAY).text(item.details);
      }

      doc.moveDown(0.3);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor(LIGHT_GRAY).stroke();
      doc.moveDown(0.5);
    }

    // ═══════════ 6. MISSING ITEMS FOR FULL RANKING ═══════════
    doc.addPage();
    this.heading(doc, '6. Missing Items for Full Ranking', DARK, ACCENT);

    doc.fontSize(10).fillColor(GRAY).text('To achieve a score of 100/100, each page needs all of the following. Here is what each page is missing:');
    doc.moveDown(0.8);

    for (const page of data.pageAnalysis.filter((p) => p.missingForFullScore.length > 0).slice(0, 20)) {
      this.checkPageBreak(doc, 60);

      const scoreColor = page.score >= 80 ? GREEN : page.score >= 60 ? ACCENT : page.score >= 40 ? AMBER : RED;
      doc.fontSize(10).fillColor(DARK).font('Helvetica-Bold').text(page.title, { continued: true })
        .fillColor(scoreColor).text(`  (${page.score}/100)`).font('Helvetica');
      doc.fontSize(8).fillColor(ACCENT).text(page.url);

      for (const item of page.missingForFullScore) {
        doc.fontSize(8).fillColor(RED).text('  \u2717 ', { continued: true }).fillColor(DARK).text(item);
      }
      doc.moveDown(0.5);
    }

    // ═══════════ 7. KEYWORD STRATEGY ═══════════
    doc.addPage();
    this.heading(doc, '7. Suggested Keywords Strategy', DARK, ACCENT);

    if (data.suggestedKeywords.primary.length > 0) {
      this.subHeading(doc, 'Primary Keywords (from titles)', DARK);
      doc.fontSize(10).fillColor(DARK).text(
        data.suggestedKeywords.primary.join('  |  '),
        { width: PAGE_W },
      );
      doc.moveDown(0.8);
    }

    if (data.suggestedKeywords.secondary.length > 0) {
      this.subHeading(doc, 'Secondary Keywords (from headings)', DARK);
      doc.fontSize(10).fillColor(DARK).text(
        data.suggestedKeywords.secondary.join('  |  '),
        { width: PAGE_W },
      );
      doc.moveDown(0.8);
    }

    if (data.suggestedKeywords.longTail.length > 0) {
      this.subHeading(doc, 'Long-tail Phrases (for targeting)', DARK);
      for (const phrase of data.suggestedKeywords.longTail) {
        doc.fontSize(9).fillColor(DARK).text(`  \u2022  ${phrase}`);
      }
      doc.moveDown(0.8);
    }

    if (data.suggestedKeywords.contentGaps.length > 0) {
      this.subHeading(doc, 'Content Gaps & Opportunities', DARK);
      for (const gap of data.suggestedKeywords.contentGaps) {
        doc.fontSize(9).fillColor(AMBER).text(`  \u26A0  `, { continued: true }).fillColor(DARK).text(gap);
      }
      doc.moveDown(0.8);
    }

    // ═══════════ 8. TOP PERFORMING PAGES ═══════════
    doc.addPage();
    this.heading(doc, '8. Top Performing Pages', DARK, ACCENT);

    for (let i = 0; i < data.bestPages.length; i++) {
      const p = data.bestPages[i];
      doc.fontSize(11).fillColor(GREEN).font('Helvetica-Bold')
        .text(`${i + 1}. ${p.title || 'Untitled'}  —  ${p.score}/100`).font('Helvetica');
      doc.fontSize(8).fillColor(ACCENT).text(p.url);
      doc.moveDown(0.5);
    }

    // ═══════════ 9. WORST PAGES ═══════════
    doc.moveDown(1);
    this.heading(doc, '9. Pages Needing Improvement', DARK, ACCENT);

    for (let i = 0; i < data.worstPages.length; i++) {
      const p = data.worstPages[i];
      this.checkPageBreak(doc, 80);

      doc.fontSize(11).fillColor(RED).font('Helvetica-Bold')
        .text(`${i + 1}. ${p.title || 'Untitled'}  —  ${p.score}/100`).font('Helvetica');
      doc.fontSize(8).fillColor(ACCENT).text(p.url);

      if (p.missingItems.length > 0) {
        doc.fontSize(8).fillColor(DARK).font('Helvetica-Bold').text('  To fix:').font('Helvetica');
        for (const item of p.missingItems) {
          doc.fontSize(8).fillColor(GRAY).text(`    \u2022 ${item}`);
        }
      }
      doc.moveDown(0.5);
    }

    // ═══════════ FOOTER PAGE ═══════════
    doc.addPage();
    doc.rect(0, 0, 595, 842).fill('#f8fafc');
    doc.rect(0, 0, 595, 8).fill(ACCENT);
    doc.moveDown(10);
    doc.fontSize(22).fillColor(DARK).font('Helvetica-Bold').text('Easy Developer', { align: 'center' }).font('Helvetica');
    doc.fontSize(12).fillColor(GRAY).text('Self-Hosted AI Developer Platform', { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(10).fillColor(GRAY).text('This report was automatically generated from crawl data.', { align: 'center' });
    doc.text('Re-crawl to update scores. Install Ollama for AI-powered insights.', { align: 'center' });

    // Add page numbers
    const totalPages = doc.bufferedPageRange();
    for (let i = 0; i < totalPages.count; i++) {
      doc.switchToPage(i);
      doc.fontSize(8).fillColor(GRAY).text(
        `Page ${i + 1} of ${totalPages.count}`,
        50, 810,
        { align: 'center', width: PAGE_W },
      );
    }

    doc.end();
    await new Promise<void>((resolve) => doc.on('end', resolve));
    return Buffer.concat(chunks);
  }

  /* ─── Helpers ───────────────────────────────────────────────── */

  private heading(doc: PDFKit.PDFDocument, title: string, color: string, accentColor: string) {
    doc.fontSize(18).fillColor(color).font('Helvetica-Bold').text(title).font('Helvetica');
    doc.moveDown(0.15);
    doc.moveTo(50, doc.y).lineTo(200, doc.y).lineWidth(3).strokeColor(accentColor).stroke();
    doc.lineWidth(1);
    doc.moveDown(0.8);
  }

  private subHeading(doc: PDFKit.PDFDocument, title: string, color: string) {
    doc.fontSize(12).fillColor(color).font('Helvetica-Bold').text(title).font('Helvetica');
    doc.moveDown(0.3);
  }

  private checkPageBreak(doc: PDFKit.PDFDocument, space = 60) {
    if (doc.y > 780 - space) {
      doc.addPage();
    }
  }
}
