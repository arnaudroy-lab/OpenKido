-- Isolation des domaines par compte GitHub (instance web multi-utilisateurs).
ALTER TABLE "Domain" ADD COLUMN "githubLogin" TEXT NOT NULL DEFAULT '';

DROP INDEX IF EXISTS "Domain_domain_key";

CREATE UNIQUE INDEX "Domain_githubLogin_domain_key" ON "Domain"("githubLogin", "domain");
CREATE INDEX "Domain_githubLogin_idx" ON "Domain"("githubLogin");
