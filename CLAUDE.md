# Easy Developer - Self-Hosted AI Platform

## Overview
Turborepo monorepo with pnpm. Self-hosted AI developer platform with JARVIS-like voice assistant.

## Stack
- **Frontend**: Next.js 15, shadcn/ui, Tailwind 4, Zustand, TanStack Query
- **Backend**: NestJS 11 microservices, Prisma, PostgreSQL 16 + pgvector
- **AI**: Ollama (local LLMs), tree-sitter (AST), BullMQ (job queue)
- **Infra**: Docker Compose, Redis 7, Turborepo

## Commands
```bash
pnpm install          # Install all dependencies
pnpm dev              # Start all services in dev mode
pnpm build            # Build all packages
pnpm test             # Run all tests
pnpm db:generate      # Generate Prisma client
pnpm db:migrate       # Run database migrations
pnpm docker:dev       # Start infrastructure (Postgres, Redis, Ollama)
```

## Architecture
- `apps/web` - Next.js 15 frontend (:3000)
- `apps/gateway` - NestJS API gateway (:4000)
- `services/ai-service` - LLM orchestration (:4001)
- `services/docs-service` - Documentation crawling + RAG (:4002)
- `services/repo-service` - Repository analysis (:4003)
- `services/security-service` - Security scanning (:4004)
- `services/report-service` - PDF generation (:4005)
- `services/personalization-service` - User memory (:4006)
- `services/voice-service` - STT/TTS (:4007)
- `services/training-service` - Fine-tuning (:4008)
- `packages/db` - Shared Prisma schema
- `packages/shared-types` - Shared TypeScript types
- `packages/tsconfig` - Shared TypeScript configs
- `packages/eslint-config` - Shared ESLint configs

## Developer Tools (`/tools`)
Unified tool pages under `apps/web/src/app/(platform)/tools/*`, backed by `services/ai-service/src/tools/*`:
- API to Interface, Code Converter, Error Debugger, Snippet Generator
- API Testing (Postman-like + rate limit / load / security scans)
- Resume Builder (ATS analysis, templates, export txt/docx/html)
- **SQL Studio** — self-hosted SQL workbench (NL→SQL, formatter, EXPLAIN analyzer, schema→ER diagram, migration diff, safe read-only query runner, SQL→ORM code)
  - Endpoints: `POST /api/tools/sql-studio/{nl-to-sql,format,explain,schema-to-diagram,migration-diff,run-query,to-code}`
  - Dialects: `postgres`, `mysql`, `sqlite`, `mssql`
  - Deps: `sql-formatter`, `node-sql-parser`, `pg`, `mysql2`, `tedious` (SQLite uses Node's built-in `node:sqlite`, no native build)
  - Safety: `run-query` parses SQL via `node-sql-parser` and rejects anything that is not a single `SELECT`; execution is wrapped in a read-only transaction with a row cap (default 500) and a timeout (default 10 s). Connection URL is never persisted.
- **Image Studio** — self-hosted image ops via `sharp` + local ONNX background removal
  - Endpoints: `POST /api/tools/image-studio/{enhance,compress,convert,cutout,smart-crop,favicon-pack,palette,exif,strip-exif,to-data-url,batch}`
  - Tabs: Enhance, Compress, Convert, Cutout, Smart Crop, Favicon Pack, Palette, EXIF, Batch, Base64
  - Deps: `sharp`, `@imgly/background-removal-node`, `exifr`, `archiver`, `to-ico`
  - Binary results returned as `{ filename, mimeType, content (base64), meta }` (same envelope as resume export)
  - 50 MB upload limit per file; batch accepts up to 20 files
  - First Cutout call downloads ~80 MB ONNX weights to `services/ai-service/.cache/bg-removal/` (gitignored)
  - Note: `@imgly/background-removal-node` bundles `sharp@0.32.6`; if its native binary is missing on pnpm install, run `node install/libvips && node_modules/.bin/prebuild-install` inside `node_modules/.pnpm/sharp@0.32.6/node_modules/sharp`

## Response Format
All API responses: `{ success: boolean, message: string, data: T }`

## Auth
JWT-based auth. All requests need `Authorization: Bearer {token}` header.
