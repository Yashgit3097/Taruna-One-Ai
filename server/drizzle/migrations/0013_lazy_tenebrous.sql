CREATE TABLE "automation_executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"rule_id" uuid NOT NULL,
	"trigger_event_id" varchar(160) NOT NULL,
	"entity_type" varchar(30) NOT NULL,
	"entity_id" uuid NOT NULL,
	"idempotency_key" varchar(220) NOT NULL,
	"status" varchar(20) DEFAULT 'SUCCESS' NOT NULL,
	"result" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error_details" text,
	"executed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follow_up_recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"entity_type" varchar(20) NOT NULL,
	"entity_id" uuid NOT NULL,
	"recommendation_key" varchar(120) NOT NULL,
	"suggested_action" varchar(200) NOT NULL,
	"reason" text NOT NULL,
	"activity_type" varchar(60) DEFAULT 'FOLLOW_UP' NOT NULL,
	"status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
	"task_id" uuid,
	"acted_by" uuid,
	"acted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_automation_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"template_key" varchar(60),
	"name" varchar(150) NOT NULL,
	"description" text,
	"trigger_type" varchar(60) NOT NULL,
	"conditions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"configuration" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_crm_profiles" ADD COLUMN "automation_config" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_rule_id_workspace_automation_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."workspace_automation_rules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_recommendations" ADD CONSTRAINT "follow_up_recommendations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_recommendations" ADD CONSTRAINT "follow_up_recommendations_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_recommendations" ADD CONSTRAINT "follow_up_recommendations_acted_by_users_id_fk" FOREIGN KEY ("acted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD CONSTRAINT "workspace_automation_rules_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD CONSTRAINT "workspace_automation_rules_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_automation_rules" ADD CONSTRAINT "workspace_automation_rules_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "automation_executions_idemp_uidx" ON "automation_executions" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "automation_executions_ws_rule_idx" ON "automation_executions" USING btree ("workspace_id","rule_id","executed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "follow_up_recs_entity_key_uidx" ON "follow_up_recommendations" USING btree ("workspace_id","entity_type","entity_id","recommendation_key");--> statement-breakpoint
CREATE INDEX "follow_up_recs_ws_status_idx" ON "follow_up_recommendations" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "ws_automation_rules_ws_idx" ON "workspace_automation_rules" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "ws_automation_rules_trigger_idx" ON "workspace_automation_rules" USING btree ("workspace_id","trigger_type","is_active");