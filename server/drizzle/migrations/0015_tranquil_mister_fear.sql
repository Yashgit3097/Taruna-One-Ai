ALTER TABLE "automation_executions" ADD COLUMN "workflow_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "current_node_id" varchar(80);--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "resume_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "wait_config" jsonb;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "node_results" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "retry_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "max_retries" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD COLUMN "workflow_status" varchar(20) DEFAULT 'ACTIVE' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD COLUMN "workflow_definition" jsonb;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "automation_executions_waiting_idx" ON "automation_executions" USING btree ("status","resume_at");