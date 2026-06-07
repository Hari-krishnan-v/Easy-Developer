'use client';

import { useState, useCallback, useRef } from 'react';
import { docsClient } from '@/lib/api-client';

export interface CrawlEvent {
  type: 'started' | 'page_crawled' | 'seo_extracted' | 'page_chunked' | 'embedding_start' | 'embedding_done' | 'completed' | 'error';
  sourceId: string;
  crawlJobId?: string;
  url?: string;
  title?: string;
  pageIndex?: number;
  totalFound?: number;
  chunks?: number;
  totalChunks?: number;
  seoScore?: number;
  pages?: number;
  message?: string;
}

const DOCS_BASE = docsClient.defaults.baseURL || '/api/proxy/docs';

export function useCrawlStream() {
  const [events, setEvents] = useState<CrawlEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<string>('');
  const eventSourceRef = useRef<EventSource | null>(null);

  const startCrawl = useCallback((sourceId: string) => {
    // Reset state
    setEvents([]);
    setIsRunning(true);
    setCurrentStatus('Connecting...');

    // Close any existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(`${DOCS_BASE}/sources/${sourceId}/crawl/stream`);
    eventSourceRef.current = es;

    es.onmessage = (e) => {
      if (e.data === '[DONE]') {
        es.close();
        setIsRunning(false);
        return;
      }

      try {
        const event: CrawlEvent = JSON.parse(e.data);
        setEvents((prev) => [...prev, event]);

        switch (event.type) {
          case 'started':
            setCurrentStatus(`Crawling ${event.url}...`);
            break;
          case 'page_crawled':
            setCurrentStatus(`Crawled page ${event.pageIndex}/${event.totalFound}: ${event.title}`);
            break;
          case 'seo_extracted':
            setCurrentStatus(`SEO score: ${event.seoScore}/100 for ${event.url}`);
            break;
          case 'page_chunked':
            setCurrentStatus(`Chunked ${event.url} into ${event.chunks} chunks`);
            break;
          case 'embedding_start':
            setCurrentStatus(`Generating embeddings for ${event.totalChunks} chunks...`);
            break;
          case 'embedding_done':
            setCurrentStatus('Embeddings complete');
            break;
          case 'completed':
            setCurrentStatus(`Done! ${event.pages} pages, ${event.chunks} chunks`);
            setIsRunning(false);
            es.close();
            break;
          case 'error':
            setCurrentStatus(`Error: ${event.message}`);
            setIsRunning(false);
            es.close();
            break;
        }
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      es.close();
      setIsRunning(false);
      setCurrentStatus('Connection lost');
    };
  }, []);

  const stop = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsRunning(false);
    setCurrentStatus('Stopped');
  }, []);

  return { events, isRunning, currentStatus, startCrawl, stop };
}
