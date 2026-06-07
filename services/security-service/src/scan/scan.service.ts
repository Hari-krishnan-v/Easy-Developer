import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import { SecurityEngineService } from '../engine/engine.service';

@Injectable()
export class ScanService {
  private readonly logger = new Logger(ScanService.name);

  constructor(private readonly engine: SecurityEngineService) {}

  async createScan(userId: string, repoId: string) {
    const scan = await prisma.securityScan.create({ data: { userId, repoId, status: 'pending' } });
    this.runScan(scan.id, repoId).catch((err) => this.logger.error(`Scan ${scan.id} failed`, err));
    return scan;
  }

  private async runScan(scanId: string, repoId: string) {
    await prisma.securityScan.update({ where: { id: scanId }, data: { status: 'scanning' } });
    try {
      const files = await prisma.repoFile.findMany({
        where: { repoId }, select: { id: true, path: true, content: true, language: true },
      });

      let criticalCount = 0, highCount = 0, mediumCount = 0, lowCount = 0, totalFindings = 0;

      for (const file of files) {
        if (!file.content || !file.language) continue;
        const findings = this.engine.scan(file.content, file.language, file.path);
        for (const f of findings) {
          await prisma.securityFinding.create({ data: { scanId, ...f } });
          totalFindings++;
          if (f.severity === 'critical') criticalCount++;
          else if (f.severity === 'high') highCount++;
          else if (f.severity === 'medium') mediumCount++;
          else if (f.severity === 'low') lowCount++;
        }
      }

      await prisma.securityScan.update({
        where: { id: scanId },
        data: { status: 'completed', findingCount: totalFindings, criticalCount, highCount, mediumCount, lowCount, completedAt: new Date() },
      });
    } catch (error) {
      await prisma.securityScan.update({ where: { id: scanId }, data: { status: 'failed', errorMessage: (error as Error).message } });
    }
  }

  async getScan(scanId: string) {
    return prisma.securityScan.findUnique({ where: { id: scanId }, include: { findings: { orderBy: { severity: 'desc' } } } });
  }
}
