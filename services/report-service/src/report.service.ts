import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);
  private readonly reportsDir = path.join(process.cwd(), 'reports');

  constructor() { fs.mkdirSync(this.reportsDir, { recursive: true }); }

  async createReport(userId: string, data: { type: string; repoId?: string; scanId?: string; title: string }) {
    const report = await prisma.report.create({
      data: { userId, type: data.type, repoId: data.repoId, scanId: data.scanId, title: data.title, status: 'generating' },
    });
    this.generateReport(report.id).catch((err) => this.logger.error(`Report failed: ${err.message}`));
    return report;
  }

  async getReport(id: string) {
    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');
    return report;
  }

  async downloadReport(id: string) {
    const report = await this.getReport(id);
    if (!report.filePath) throw new NotFoundException('Report file not ready');
    return { buffer: fs.readFileSync(report.filePath), filename: `${report.title.replace(/\s+/g, '-')}.pdf` };
  }

  private async generateReport(reportId: string) {
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) return;

    const filePath = path.join(this.reportsDir, `${reportId}.pdf`);
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(24).text('Easy Developer Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(16).text(report.title, { align: 'center' });
    doc.moveDown();
    doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`, { align: 'center' });
    doc.moveDown(2);

    if (report.type === 'repo_analysis' && report.repoId) {
      const smells = await prisma.codeSmell.findMany({ where: { repoId: report.repoId } });
      doc.fontSize(14).text(`Code Smells (${smells.length})`);
      doc.moveDown(0.5);
      for (const s of smells.slice(0, 50)) {
        doc.fontSize(9).text(`[${s.severity.toUpperCase()}] ${s.type} - ${s.filePath}:${s.line}`);
      }
    } else if (report.type === 'security_scan' && report.scanId) {
      const scan = await prisma.securityScan.findUnique({ where: { id: report.scanId }, include: { findings: true } });
      if (scan) {
        doc.fontSize(14).text('Security Scan Summary');
        doc.fontSize(10).text(`Critical: ${scan.criticalCount} | High: ${scan.highCount} | Medium: ${scan.mediumCount} | Low: ${scan.lowCount}`);
        doc.moveDown();
        for (const f of scan.findings.slice(0, 50)) {
          doc.fontSize(9).text(`[${f.severity.toUpperCase()}] ${f.title} - ${f.filePath}:${f.line}`);
        }
      }
    }

    doc.end();
    await new Promise<void>((resolve) => stream.on('finish', resolve));
    const stats = fs.statSync(filePath);
    await prisma.report.update({ where: { id: reportId }, data: { status: 'completed', filePath, fileSize: stats.size } });
  }
}
