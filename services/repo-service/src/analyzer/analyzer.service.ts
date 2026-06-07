import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import { ParserService } from '../parser/parser.service';
import { CodeSmellDetector } from './detectors/code-smell.detector';
import { ComplexityDetector } from './detectors/complexity.detector';

@Injectable()
export class AnalyzerService {
  private readonly logger = new Logger(AnalyzerService.name);

  constructor(
    private readonly parser: ParserService,
    private readonly smellDetector: CodeSmellDetector,
    private readonly complexityDetector: ComplexityDetector,
  ) {}

  async analyzeRepo(repoId: string) {
    this.logger.log(`Analyzing repository ${repoId}`);
    await prisma.repository.update({ where: { id: repoId }, data: { status: 'analyzing' } });

    try {
      const files = await prisma.repoFile.findMany({
        where: { repoId },
        select: { id: true, path: true, content: true, language: true, lines: true },
      });

      for (const file of files) {
        if (!file.content || !file.language) continue;
        const parseResult = this.parser.parse(file.content, file.language);

        const smells = this.smellDetector.detect(file.content, parseResult, file.path);
        for (const smell of smells) {
          await prisma.codeSmell.create({
            data: { repoId, fileId: file.id, filePath: file.path, ...smell },
          });
        }

        const metrics = this.complexityDetector.analyze(file.content, parseResult, file.path);
        for (const metric of metrics) {
          await prisma.repoMetric.create({ data: { repoId, filePath: file.path, ...metric } });
        }
      }

      await prisma.repository.update({
        where: { id: repoId },
        data: { status: 'completed', analyzedAt: new Date() },
      });
    } catch (error) {
      await prisma.repository.update({
        where: { id: repoId },
        data: { status: 'failed', errorMessage: (error as Error).message },
      });
    }
  }
}
