import { Controller, Post, Body, Headers, UploadedFile, UseInterceptors, Get, Param, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { UploadService } from './upload.service';
import { prisma } from '@easy-developer/db';

const uploadDir = path.join(process.cwd(), 'uploads', 'tmp');
fs.mkdirSync(uploadDir, { recursive: true });

@Controller('repos')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({
      destination: uploadDir,
      filename: (_req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname}`);
      },
    }),
    limits: { fileSize: 1024 * 1024 * 1024 }, // 1GB
  }))
  async upload(
    @Headers('x-user-id') userId: string,
    @Body('name') name: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!userId) {
      throw new BadRequestException('x-user-id header is required');
    }
    if (!file) {
      throw new BadRequestException('A ZIP file is required');
    }
    if (!name?.trim()) {
      throw new BadRequestException('Repository name is required');
    }
    try {
      return await this.uploadService.processUpload(userId, name.trim(), file);
    } finally {
      // Clean up the temp upload file
      fs.unlink(file.path, () => {});
    }
  }

  @Get()
  async list(@Headers('x-user-id') userId: string) {
    return prisma.repository.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return prisma.repository.findUnique({
      where: { id },
      include: { _count: { select: { files: true, codeSmells: true } } },
    });
  }

  @Get(':id/smells')
  async getSmells(@Param('id') id: string) {
    return prisma.codeSmell.findMany({ where: { repoId: id }, orderBy: [{ severity: 'desc' }] });
  }

  @Get(':id/metrics')
  async getMetrics(@Param('id') id: string) {
    return prisma.repoMetric.findMany({ where: { repoId: id } });
  }
}
