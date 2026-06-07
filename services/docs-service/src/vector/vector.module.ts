import { Module } from '@nestjs/common';
import { EmbeddingModule } from '../embedding/embedding.module';
import { VectorSearchService } from './vector-search.service';

@Module({
  imports: [EmbeddingModule],
  providers: [VectorSearchService],
  exports: [VectorSearchService],
})
export class VectorModule {}
