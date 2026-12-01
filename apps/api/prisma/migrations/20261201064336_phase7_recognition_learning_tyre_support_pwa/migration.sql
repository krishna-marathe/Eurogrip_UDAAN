-- CreateEnum
CREATE TYPE "RecognitionTier" AS ENUM ('PARTNER', 'SKILLED', 'EXPERT');

-- CreateEnum
CREATE TYPE "RecognitionAwardStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "LearningDifficulty" AS ENUM ('FOUNDATIONAL', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "PracticalOutcome" AS ENUM ('COMPETENT', 'NEEDS_PRACTICE', 'NOT_ASSESSED');

-- CreateEnum
CREATE TYPE "ObservationState" AS ENUM ('OBSERVED', 'NOT_OBSERVED', 'UNCERTAIN');

-- CreateEnum
CREATE TYPE "TyreHealthOutcome" AS ENUM ('NO_OBVIOUS_CONCERNS', 'FURTHER_ASSESSMENT_REQUIRED', 'REPLACEMENT_DISCUSSION_RECOMMENDED');

-- CreateEnum
CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SupportTicketPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "KnowledgeSourceType" AS ENUM ('VERIFIED_GUIDANCE', 'DEMO_EDUCATIONAL');

-- CreateTable
CREATE TABLE "LearningModule" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT NOT NULL,
    "titleMr" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "descriptionHi" TEXT NOT NULL,
    "descriptionMr" TEXT NOT NULL,
    "difficulty" "LearningDifficulty" NOT NULL DEFAULT 'FOUNDATIONAL',
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 15,
    "prerequisiteCode" TEXT,
    "isRequiredFor" "RecognitionTier",
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "LearningModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningModuleVersion" (
    "id" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "passScorePct" INTEGER NOT NULL DEFAULT 70,
    "changelog" TEXT NOT NULL,
    "publishedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningModuleVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningLesson" (
    "id" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT NOT NULL,
    "titleMr" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "contentHi" TEXT NOT NULL,
    "contentMr" TEXT NOT NULL,

    CONSTRAINT "LearningLesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningProgress" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "moduleVersion" INTEGER NOT NULL DEFAULT 1,
    "completedCount" INTEGER NOT NULL DEFAULT 0,
    "totalLessons" INTEGER NOT NULL DEFAULT 1,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMPTZ(6),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "LearningProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuizQuestion" (
    "id" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "promptHi" TEXT NOT NULL,
    "promptMr" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "optionsHi" JSONB NOT NULL,
    "optionsMr" JSONB NOT NULL,
    "correctIndex" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,

    CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentAttempt" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "moduleId" UUID NOT NULL,
    "moduleVersion" INTEGER NOT NULL,
    "scorePct" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "submittedIndex" JSONB NOT NULL,
    "submittedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PracticalSkillAssessment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "assessorId" UUID NOT NULL,
    "targetLevel" "RecognitionTier" NOT NULL,
    "assessmentVersion" TEXT NOT NULL DEFAULT 'RUBRIC-v1.0',
    "rubricScores" JSONB NOT NULL,
    "outcome" "PracticalOutcome" NOT NULL,
    "evidenceNotes" TEXT NOT NULL,
    "assessedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PracticalSkillAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecognitionPolicyVersion" (
    "id" UUID NOT NULL,
    "version" TEXT NOT NULL,
    "requiredFoundational" INTEGER NOT NULL DEFAULT 2,
    "requiredAdvanced" INTEGER NOT NULL DEFAULT 2,
    "validityDays" INTEGER NOT NULL DEFAULT 365,
    "notes" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecognitionPolicyVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecognitionAward" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "workshopId" UUID NOT NULL,
    "level" "RecognitionTier" NOT NULL,
    "status" "RecognitionAwardStatus" NOT NULL DEFAULT 'ACTIVE',
    "policyVersion" TEXT NOT NULL DEFAULT 'REC-v1.0',
    "issuedById" UUID NOT NULL,
    "issuedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),
    "revokeReason" TEXT,

    CONSTRAINT "RecognitionAward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecognitionHistory" (
    "id" UUID NOT NULL,
    "awardId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" UUID NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecognitionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfessionalIdentityCard" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "userId" UUID,
    "publicToken" TEXT NOT NULL,
    "displayLevel" "RecognitionTier" NOT NULL DEFAULT 'PARTNER',
    "issuedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ProfessionalIdentityCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TyreHealthCheck" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "recordedById" UUID NOT NULL,
    "clientOperationId" TEXT,
    "vehicleCategory" "TyreVehicleCategory" NOT NULL,
    "tyrePosition" TEXT NOT NULL,
    "tyreSize" TEXT,
    "pressurePsi" DOUBLE PRECISION,
    "outcome" "TyreHealthOutcome" NOT NULL,
    "notes" TEXT,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TyreHealthCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TyreHealthObservation" (
    "id" UUID NOT NULL,
    "healthCheckId" UUID NOT NULL,
    "aspect" TEXT NOT NULL,
    "state" "ObservationState" NOT NULL,
    "detail" TEXT,

    CONSTRAINT "TyreHealthObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeArticle" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sourceType" "KnowledgeSourceType" NOT NULL DEFAULT 'DEMO_EDUCATIONAL',
    "title" TEXT NOT NULL,
    "titleHi" TEXT NOT NULL,
    "titleMr" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "bodyHi" TEXT NOT NULL,
    "bodyMr" TEXT NOT NULL,
    "isDemoSeed" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "KnowledgeArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportTicket" (
    "id" UUID NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "workshopId" UUID NOT NULL,
    "regionId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "clientOperationId" TEXT,
    "subject" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" "SupportTicketPriority" NOT NULL DEFAULT 'NORMAL',
    "assignedRole" "Role" NOT NULL DEFAULT 'REGIONAL_ADMIN',
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
    "resolutionSummary" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportTicketMessage" (
    "id" UUID NOT NULL,
    "ticketId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportTicketMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "linkPath" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "learningUpdates" BOOLEAN NOT NULL DEFAULT true,
    "equipmentUpdates" BOOLEAN NOT NULL DEFAULT true,
    "supportUpdates" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringEngagementTask" (
    "id" UUID NOT NULL,
    "workshopId" UUID NOT NULL,
    "taskType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dueAt" TIMESTAMPTZ(6) NOT NULL,
    "completedAt" TIMESTAMPTZ(6),

    CONSTRAINT "RecurringEngagementTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LearningModule_code_key" ON "LearningModule"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LearningModuleVersion_moduleId_version_key" ON "LearningModuleVersion"("moduleId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "LearningLesson_moduleId_sortOrder_key" ON "LearningLesson"("moduleId", "sortOrder");

-- CreateIndex
CREATE INDEX "LearningProgress_workshopId_isCompleted_idx" ON "LearningProgress"("workshopId", "isCompleted");

-- CreateIndex
CREATE UNIQUE INDEX "LearningProgress_userId_moduleId_key" ON "LearningProgress"("userId", "moduleId");

-- CreateIndex
CREATE UNIQUE INDEX "QuizQuestion_moduleId_sortOrder_key" ON "QuizQuestion"("moduleId", "sortOrder");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_userId_moduleId_submittedAt_idx" ON "AssessmentAttempt"("userId", "moduleId", "submittedAt");

-- CreateIndex
CREATE INDEX "PracticalSkillAssessment_userId_targetLevel_assessedAt_idx" ON "PracticalSkillAssessment"("userId", "targetLevel", "assessedAt");

-- CreateIndex
CREATE INDEX "PracticalSkillAssessment_workshopId_idx" ON "PracticalSkillAssessment"("workshopId");

-- CreateIndex
CREATE UNIQUE INDEX "RecognitionPolicyVersion_version_key" ON "RecognitionPolicyVersion"("version");

-- CreateIndex
CREATE INDEX "RecognitionAward_workshopId_level_status_idx" ON "RecognitionAward"("workshopId", "level", "status");

-- CreateIndex
CREATE INDEX "RecognitionAward_userId_level_status_idx" ON "RecognitionAward"("userId", "level", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ProfessionalIdentityCard_publicToken_key" ON "ProfessionalIdentityCard"("publicToken");

-- CreateIndex
CREATE INDEX "ProfessionalIdentityCard_workshopId_isActive_idx" ON "ProfessionalIdentityCard"("workshopId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "TyreHealthCheck_clientOperationId_key" ON "TyreHealthCheck"("clientOperationId");

-- CreateIndex
CREATE INDEX "TyreHealthCheck_workshopId_recordedAt_idx" ON "TyreHealthCheck"("workshopId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "KnowledgeArticle_slug_key" ON "KnowledgeArticle"("slug");

-- CreateIndex
CREATE INDEX "KnowledgeArticle_category_idx" ON "KnowledgeArticle"("category");

-- CreateIndex
CREATE UNIQUE INDEX "SupportTicket_ticketNumber_key" ON "SupportTicket"("ticketNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SupportTicket_clientOperationId_key" ON "SupportTicket"("clientOperationId");

-- CreateIndex
CREATE INDEX "SupportTicket_regionId_status_idx" ON "SupportTicket"("regionId", "status");

-- CreateIndex
CREATE INDEX "SupportTicket_workshopId_status_idx" ON "SupportTicket"("workshopId", "status");

-- CreateIndex
CREATE INDEX "SupportTicketMessage_ticketId_createdAt_idx" ON "SupportTicketMessage"("ticketId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE INDEX "RecurringEngagementTask_workshopId_completedAt_idx" ON "RecurringEngagementTask"("workshopId", "completedAt");

-- AddForeignKey
ALTER TABLE "LearningModuleVersion" ADD CONSTRAINT "LearningModuleVersion_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "LearningModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningLesson" ADD CONSTRAINT "LearningLesson_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "LearningModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningProgress" ADD CONSTRAINT "LearningProgress_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningProgress" ADD CONSTRAINT "LearningProgress_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "LearningModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "LearningModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "LearningModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticalSkillAssessment" ADD CONSTRAINT "PracticalSkillAssessment_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecognitionAward" ADD CONSTRAINT "RecognitionAward_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecognitionHistory" ADD CONSTRAINT "RecognitionHistory_awardId_fkey" FOREIGN KEY ("awardId") REFERENCES "RecognitionAward"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfessionalIdentityCard" ADD CONSTRAINT "ProfessionalIdentityCard_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyreHealthCheck" ADD CONSTRAINT "TyreHealthCheck_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TyreHealthObservation" ADD CONSTRAINT "TyreHealthObservation_healthCheckId_fkey" FOREIGN KEY ("healthCheckId") REFERENCES "TyreHealthCheck"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTicketMessage" ADD CONSTRAINT "SupportTicketMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
