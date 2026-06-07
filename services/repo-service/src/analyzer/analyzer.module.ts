import { Module } from '@nestjs/common';
import { AnalyzerService } from './analyzer.service';
import { CodeSmellDetector } from './detectors/code-smell.detector';
import { ComplexityDetector } from './detectors/complexity.detector';
import { ParserModule } from '../parser/parser.module';

@Module({
  imports: [ParserModule],
  providers: [AnalyzerService, CodeSmellDetector, ComplexityDetector],
  exports: [AnalyzerService],
})
export class AnalyzerModule {}
