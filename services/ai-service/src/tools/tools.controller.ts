import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { UploadedFiles } from '@nestjs/common';
import { ApiToInterfaceService } from './api-to-interface.service';
import { ImageStudioService } from './image-studio.service';
import { ImageFormat } from './image-studio.types';
import { CodeConvertService } from './code-convert.service';
import { ErrorDebuggerService } from './error-debugger.service';
import { SnippetGeneratorService } from './snippet-generator.service';
import {
  ApiTestingService,
  ApiTestRequest,
  RateLimitTestRequest,
  LoadTestRequest,
  SecurityTestRequest,
} from './api-testing.service';
import { ResumeBuilderService, ResumeData } from './resume-builder.service';
import { SqlStudioService } from './sql-studio/sql-studio.service';
import type {
  ExplainAnalyzeDto,
  FormatDto,
  MigrationDiffDto,
  NlToSqlDto,
  RunQueryDto,
  SchemaToMermaidDto,
  SqlToCodeDto,
} from './sql-studio/sql-studio.types';

@Controller('tools')
export class ToolsController {
  constructor(
    private readonly apiToInterface: ApiToInterfaceService,
    private readonly codeConvert: CodeConvertService,
    private readonly errorDebugger: ErrorDebuggerService,
    private readonly snippetGenerator: SnippetGeneratorService,
    private readonly apiTesting: ApiTestingService,
    private readonly resumeBuilder: ResumeBuilderService,
    private readonly imageStudio: ImageStudioService,
    private readonly sqlStudio: SqlStudioService,
  ) {}

  // ─── SQL Studio ──────────────────────────────────────────────────

  @Post('sql-studio/nl-to-sql')
  async sqlNlToSql(@Body() body: NlToSqlDto) {
    return this.sqlStudio.nlToSql(body);
  }

  @Post('sql-studio/format')
  async sqlFormat(@Body() body: FormatDto) {
    return this.sqlStudio.format(body);
  }

  @Post('sql-studio/explain')
  async sqlExplain(@Body() body: ExplainAnalyzeDto) {
    return this.sqlStudio.analyzeExplain(body);
  }

  @Post('sql-studio/schema-to-diagram')
  async sqlSchemaToDiagram(@Body() body: SchemaToMermaidDto) {
    return this.sqlStudio.schemaToMermaid(body);
  }

  @Post('sql-studio/migration-diff')
  async sqlMigrationDiff(@Body() body: MigrationDiffDto) {
    return this.sqlStudio.migrationDiff(body);
  }

  @Post('sql-studio/run-query')
  async sqlRunQuery(@Body() body: RunQueryDto) {
    return this.sqlStudio.runQuery(body);
  }

  @Post('sql-studio/to-code')
  async sqlToCode(@Body() body: SqlToCodeDto) {
    return this.sqlStudio.sqlToCode(body);
  }

  // ─── Image Studio ────────────────────────────────────────────────

  private ensureFile(file: { buffer: Buffer; originalname: string; mimetype: string } | undefined) {
    if (!file) throw new BadRequestException('No file uploaded (field name: "file").');
    return file;
  }

  private asBinary(buffer: Buffer, filename: string, mimeType: string, meta: any = {}) {
    return {
      filename,
      mimeType,
      content: buffer.toString('base64'),
      meta,
    };
  }

  private parseJson<T>(value: string | undefined, fallback: T): T {
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  @Post('image-studio/enhance')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgEnhance(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body() body: { options?: string },
  ) {
    const f = this.ensureFile(file);
    const options = this.parseJson<any>(body.options, {});
    const r = await this.imageStudio.enhance(f.buffer, options);
    return this.asBinary(r.buffer, `enhanced-${f.originalname}.png`, 'image/png', {
      width: r.width,
      height: r.height,
      originalWidth: r.originalWidth,
      originalHeight: r.originalHeight,
      size: r.size,
    });
  }

  @Post('image-studio/compress')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgCompress(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body() body: { options?: string },
  ) {
    const f = this.ensureFile(file);
    const options = this.parseJson<any>(body.options, {});
    const r = await this.imageStudio.compress(f.buffer, options);
    const ext = r.format === 'jpeg' ? 'jpg' : r.format;
    return this.asBinary(r.buffer, `compressed-${f.originalname}.${ext}`, `image/${r.format}`, {
      originalSize: r.originalSize,
      compressedSize: r.compressedSize,
      ratio: r.ratio,
    });
  }

  @Post('image-studio/convert')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgConvert(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body() body: { format?: ImageFormat; quality?: string },
  ) {
    const f = this.ensureFile(file);
    const format = (body.format ?? 'webp') as ImageFormat;
    const r = await this.imageStudio.convert(f.buffer, format, {
      quality: body.quality ? Number(body.quality) : undefined,
    });
    const ext = r.format === 'jpeg' ? 'jpg' : r.format;
    return this.asBinary(r.buffer, `converted-${f.originalname}.${ext}`, `image/${r.format}`);
  }

  @Post('image-studio/cutout')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgCutout(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    const f = this.ensureFile(file);
    try {
      const r = await this.imageStudio.removeBackground(f.buffer);
      return this.asBinary(r.buffer, `cutout-${f.originalname}.png`, 'image/png');
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Post('image-studio/smart-crop')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgSmartCrop(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body() body: { preset?: string },
  ) {
    const f = this.ensureFile(file);
    const r = await this.imageStudio.smartCrop(f.buffer, body.preset ?? 'og-image');
    return this.asBinary(r.buffer, `${r.preset}-${f.originalname}.png`, 'image/png', {
      width: r.width,
      height: r.height,
    });
  }

  @Post('image-studio/favicon-pack')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgFaviconPack(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    const f = this.ensureFile(file);
    const r = await this.imageStudio.faviconPack(f.buffer);
    return this.asBinary(r.zip, 'favicon-pack.zip', 'application/zip');
  }

  @Post('image-studio/palette')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgPalette(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body() body: { count?: string },
  ) {
    const f = this.ensureFile(file);
    return this.imageStudio.extractPalette(f.buffer, body.count ? Number(body.count) : 5);
  }

  @Post('image-studio/exif')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgExif(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    const f = this.ensureFile(file);
    return this.imageStudio.readExif(f.buffer);
  }

  @Post('image-studio/strip-exif')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgStripExif(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    const f = this.ensureFile(file);
    const r = await this.imageStudio.stripExif(f.buffer);
    return this.asBinary(r.buffer, `stripped-${f.originalname}`, f.mimetype || 'image/jpeg');
  }

  @Post('image-studio/to-data-url')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async imgToDataUrl(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
  ) {
    const f = this.ensureFile(file);
    return this.imageStudio.toDataUrl(f.buffer, f.mimetype || 'image/png');
  }

  @Post('image-studio/batch')
  @UseInterceptors(
    FilesInterceptor('files', 20, { limits: { fileSize: 50 * 1024 * 1024 } }),
  )
  async imgBatch(
    @UploadedFiles() files: { buffer: Buffer; originalname: string; mimetype: string }[] | undefined,
    @Body() body: { operation?: 'compress' | 'convert' | 'enhance' | 'strip-exif'; options?: string },
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files uploaded (field name: "files").');
    }
    const options = this.parseJson<any>(body.options, {});
    const op = body.operation ?? 'compress';
    const r = await this.imageStudio.batch(files, op, options);
    return this.asBinary(r.zip, `batch-${op}.zip`, 'application/zip', { manifest: r.manifest });
  }

  @Post('api-to-interface')
  async convertApiToInterface(
    @Body() body: { jsonInput: string; language: string; rootName?: string },
  ) {
    return this.apiToInterface.convert(
      body.jsonInput,
      body.language,
      body.rootName,
    );
  }

  @Post('code-convert')
  async convertCode(
    @Body() body: { code: string; fromLanguage: string; toLanguage: string },
  ) {
    return this.codeConvert.convert(
      body.code,
      body.fromLanguage,
      body.toLanguage,
    );
  }

  @Post('error-debug')
  async debugError(
    @Body()
    body: {
      error: string;
      stackTrace?: string;
      code?: string;
      language?: string;
    },
  ) {
    return this.errorDebugger.debug(
      body.error,
      body.stackTrace,
      body.code,
      body.language,
    );
  }

  @Post('snippet-generate')
  async generateSnippet(
    @Body() body: { description: string; language: string; framework?: string },
  ) {
    return this.snippetGenerator.generate(
      body.description,
      body.language,
      body.framework,
    );
  }

  // ─── API Testing Endpoints ───────────────────────────────────────

  @Post('api-test/send')
  async apiTestSend(@Body() body: ApiTestRequest) {
    return this.apiTesting.sendRequest(body);
  }

  @Post('api-test/rate-limit')
  async apiTestRateLimit(@Body() body: RateLimitTestRequest) {
    return this.apiTesting.testRateLimit(body);
  }

  @Post('api-test/load')
  async apiTestLoad(@Body() body: LoadTestRequest) {
    return this.apiTesting.testLoad(body);
  }

  @Post('api-test/security')
  async apiTestSecurity(@Body() body: SecurityTestRequest) {
    return this.apiTesting.testSecurity(body);
  }

  // ─── Resume Builder Endpoints ────────────────────────────────────

  @Post('resume/templates')
  async resumeTemplates(@Body() body: { profession?: string }) {
    return {
      templates: this.resumeBuilder.listTemplates(body.profession),
      suggested: body.profession ? this.resumeBuilder.suggestTemplate(body.profession) : null,
    };
  }

  @Post('resume/upload')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  async resumeUpload(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body() body: { profession?: string; jobDescription?: string },
  ) {
    if (!file) throw new BadRequestException('No file uploaded (field name: "file").');
    let resumeText: string;
    try {
      resumeText = await this.resumeBuilder.extractTextFromFile(
        file.buffer,
        file.originalname,
        file.mimetype,
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
    if (!resumeText || resumeText.length < 40) {
      throw new BadRequestException(
        'Extracted resume text is empty or too short. The file may be a scanned image — try a text-based PDF or paste text directly.',
      );
    }
    const result = await this.resumeBuilder.analyze(
      resumeText,
      body?.profession,
      body?.jobDescription,
    );
    return { ...result, resumeText, filename: file.originalname };
  }

  @Post('resume/analyze')
  async resumeAnalyze(
    @Body()
    body: {
      resumeText: string;
      profession?: string;
      jobDescription?: string;
    },
  ) {
    return this.resumeBuilder.analyze(
      body.resumeText,
      body.profession,
      body.jobDescription,
    );
  }

  @Post('resume/generate')
  async resumeGenerate(
    @Body()
    body: {
      data: ResumeData;
      jobDescription?: string;
      profession?: string;
      templateId?: string;
    },
  ) {
    return this.resumeBuilder.generate(
      body.data,
      body.jobDescription,
      body.profession,
      body.templateId,
    );
  }

  @Post('resume/cover-letter')
  async resumeCoverLetter(
    @Body()
    body: {
      data: ResumeData;
      jobDescription: string;
      tone?: 'professional' | 'friendly' | 'concise';
    },
  ) {
    return this.resumeBuilder.coverLetter(body.data, body.jobDescription, body.tone);
  }

  @Post('resume/export')
  async resumeExport(
    @Body() body: { data: ResumeData; format: 'text' | 'docx' | 'html' },
  ) {
    if (body.format === 'html') {
      return {
        filename: 'resume.html',
        mimeType: 'text/html',
        content: this.resumeBuilder.renderHtml(body.data),
      };
    }
    if (body.format === 'docx') {
      return {
        filename: 'resume.docx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        content: this.resumeBuilder.renderDocxXml(body.data),
      };
    }
    return {
      filename: 'resume.txt',
      mimeType: 'text/plain',
      content: this.resumeBuilder.renderPlainText(body.data),
    };
  }
}
