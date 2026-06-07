import { Module } from '@nestjs/common';
import { ToolsController } from './tools.controller';
import { ApiToInterfaceService } from './api-to-interface.service';
import { CodeConvertService } from './code-convert.service';
import { ErrorDebuggerService } from './error-debugger.service';
import { SnippetGeneratorService } from './snippet-generator.service';
import { ApiTestingService } from './api-testing.service';
import { ResumeBuilderService } from './resume-builder.service';
import { ImageStudioService } from './image-studio.service';
import { SqlStudioService } from './sql-studio/sql-studio.service';
import { LlmModule } from '../llm/llm.module';

@Module({
  imports: [LlmModule],
  controllers: [ToolsController],
  providers: [
    ApiToInterfaceService,
    CodeConvertService,
    ErrorDebuggerService,
    SnippetGeneratorService,
    ApiTestingService,
    ResumeBuilderService,
    ImageStudioService,
    SqlStudioService,
  ],
  exports: [
    ApiToInterfaceService,
    CodeConvertService,
    ErrorDebuggerService,
    SnippetGeneratorService,
    ApiTestingService,
    ResumeBuilderService,
    ImageStudioService,
    SqlStudioService,
  ],
})
export class ToolsModule {}
