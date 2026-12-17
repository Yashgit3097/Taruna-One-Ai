CREATE TABLE "quotation_email_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"quotation_id" uuid NOT NULL,
	"template_id" uuid,
	"recipient_email" varchar(255) NOT NULL,
	"subject" varchar(255) NOT NULL,
	"provider" varchar(40) NOT NULL,
	"message_id" varchar(255),
	"delivery_status" varchar(30) NOT NULL,
	"error_message" text,
	"sent_by" uuid NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "category" varchar(40) DEFAULT 'CLASSIC' NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "layout_key" varchar(40) DEFAULT 'classic' NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "is_built_in" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "company_website" varchar(255);--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "layout_config" jsonb;--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "visibility_config" jsonb;--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "quotations" ADD COLUMN "template_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation_email_logs" ADD CONSTRAINT "quotation_email_logs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_email_logs" ADD CONSTRAINT "quotation_email_logs_quotation_id_quotations_id_fk" FOREIGN KEY ("quotation_id") REFERENCES "public"."quotations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_email_logs" ADD CONSTRAINT "quotation_email_logs_template_id_quotation_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."quotation_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_email_logs" ADD CONSTRAINT "quotation_email_logs_sent_by_users_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quotation_email_logs_ws_idx" ON "quotation_email_logs" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "quotation_email_logs_quotation_idx" ON "quotation_email_logs" USING btree ("quotation_id","sent_at");--> statement-breakpoint
ALTER TABLE "quotation_templates" ADD CONSTRAINT "quotation_templates_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_template_id_quotation_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."quotation_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quotation_templates_ws_active_idx" ON "quotation_templates" USING btree ("workspace_id","is_active");