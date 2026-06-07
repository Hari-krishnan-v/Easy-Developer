-- CreateTable
CREATE TABLE "seo_data" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "page_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "title_length" INTEGER NOT NULL DEFAULT 0,
    "meta_description" TEXT,
    "meta_desc_length" INTEGER NOT NULL DEFAULT 0,
    "h1_count" INTEGER NOT NULL DEFAULT 0,
    "h2_count" INTEGER NOT NULL DEFAULT 0,
    "h3_count" INTEGER NOT NULL DEFAULT 0,
    "img_count" INTEGER NOT NULL DEFAULT 0,
    "img_without_alt" INTEGER NOT NULL DEFAULT 0,
    "internal_links" INTEGER NOT NULL DEFAULT 0,
    "external_links" INTEGER NOT NULL DEFAULT 0,
    "word_count" INTEGER NOT NULL DEFAULT 0,
    "has_canonical" BOOLEAN NOT NULL DEFAULT false,
    "canonical_url" TEXT,
    "has_robots_meta" BOOLEAN NOT NULL DEFAULT false,
    "robots_content" TEXT,
    "og_title" TEXT,
    "og_description" TEXT,
    "og_image" TEXT,
    "twitter_card" TEXT,
    "load_time_ms" INTEGER NOT NULL DEFAULT 0,
    "content_length" INTEGER NOT NULL DEFAULT 0,
    "seo_score" INTEGER NOT NULL DEFAULT 0,
    "issues" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seo_data_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "seo_data_page_id_key" ON "seo_data"("page_id");

-- CreateIndex
CREATE INDEX "seo_data_source_id_idx" ON "seo_data"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "seo_data_source_id_url_key" ON "seo_data"("source_id", "url");

-- AddForeignKey
ALTER TABLE "seo_data" ADD CONSTRAINT "seo_data_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "doc_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seo_data" ADD CONSTRAINT "seo_data_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "doc_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
