export type SourceType = 'url' | 'sitemap' | 'file';
export type CrawlStatus = 'pending' | 'crawling' | 'completed' | 'failed';

export interface DocSource {
  id: string;
  name: string;
  url: string;
  type: SourceType;
  status: CrawlStatus;
  pageCount: number;
  chunkCount: number;
  lastCrawledAt?: string;
  createdAt: string;
}

export interface CreateSourceDto {
  name: string;
  url: string;
  type: SourceType;
  maxPages?: number;
  maxDepth?: number;
}

export interface DocChunk {
  id: string;
  sourceId: string;
  pageUrl: string;
  content: string;
  title?: string;
  score?: number;
}

export interface SearchDocsDto {
  query: string;
  sourceIds?: string[];
  limit?: number;
}

export interface SearchResult {
  chunks: DocChunk[];
  query: string;
  totalResults: number;
}
