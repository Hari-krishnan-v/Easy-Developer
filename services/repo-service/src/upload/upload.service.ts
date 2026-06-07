import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'repos');

  constructor() {
    fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  async processUpload(userId: string, name: string, file: Express.Multer.File) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException(`User not found: ${userId}`);
    }

    const repo = await prisma.repository.create({
      data: { userId, name, status: 'uploading' },
    });

    const extractDir = path.join(this.uploadDir, repo.id);
    fs.mkdirSync(extractDir, { recursive: true });

    try {
      this.logger.log(`Extracting ZIP from ${file.path} (${(file.size / 1024 / 1024).toFixed(1)} MB)`);
      execSync(`unzip -o -q "${file.path}" -d "${extractDir}"`, {
        timeout: 120_000,
        maxBuffer: 10 * 1024 * 1024,
      });

      const files = this.listFiles(extractDir);
      let totalLines = 0;
      const languages: Record<string, number> = {};

      for (const filePath of files) {
        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n').length;
        totalLines += lines;

        const ext = path.extname(filePath).toLowerCase();
        const lang = this.extToLanguage(ext);
        if (lang) {
          languages[lang] = (languages[lang] || 0) + 1;
          await prisma.repoFile.create({
            data: {
              repoId: repo.id,
              path: path.relative(extractDir, filePath),
              language: lang,
              lines,
              size: Buffer.byteLength(content),
              content,
            },
          });
        }
      }

      const primaryLanguage = Object.entries(languages).sort((a, b) => b[1] - a[1])[0]?.[0];

      await prisma.repository.update({
        where: { id: repo.id },
        data: {
          status: 'parsing',
          fileCount: files.length,
          totalLines,
          language: primaryLanguage,
          storagePath: extractDir,
        },
      });

      return repo;
    } catch (error) {
      await prisma.repository.update({
        where: { id: repo.id },
        data: { status: 'failed', errorMessage: (error as Error).message },
      });
      throw error;
    }
  }

  private listFiles(dir: string): string[] {
    const results: string[] = [];
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!['node_modules', '.git', 'dist', '__pycache__', '.next'].includes(entry.name)) {
          results.push(...this.listFiles(fullPath));
        }
      } else {
        results.push(fullPath);
      }
    }
    return results;
  }

  private extToLanguage(ext: string): string | null {
    const map: Record<string, string> = {
      '.ts': 'typescript', '.tsx': 'typescript',
      '.js': 'javascript', '.jsx': 'javascript',
      '.py': 'python', '.java': 'java', '.go': 'go',
      '.rs': 'rust', '.rb': 'ruby', '.php': 'php',
    };
    return map[ext] || null;
  }
}
