-- Trigram indexes serve substring search on titles.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "Incident_severity_declaredAt_idx" ON "Incident"("severity", "declaredAt");

-- CreateIndex
CREATE INDEX "Incident_title_idx" ON "Incident" USING GIN ("title" gin_trgm_ops);
