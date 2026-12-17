CREATE TABLE "workspace_activity_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"activity_key" varchar(50) NOT NULL,
	"label" varchar(100) NOT NULL,
	"description" text,
	"default_duration" integer,
	"icon" varchar(40) DEFAULT 'Calendar',
	"colour" varchar(20) DEFAULT '#0f172a',
	"is_active" boolean DEFAULT true NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_crm_fields" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"entity_type" varchar(30) NOT NULL,
	"field_key" varchar(80) NOT NULL,
	"label" varchar(120) NOT NULL,
	"description" text,
	"field_type" varchar(30) NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"validation_rules" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"searchable" boolean DEFAULT true NOT NULL,
	"filterable" boolean DEFAULT false NOT NULL,
	"visible_in_list" boolean DEFAULT false NOT NULL,
	"visible_in_details" boolean DEFAULT true NOT NULL,
	"visible_in_form" boolean DEFAULT true NOT NULL,
	"default_value" jsonb,
	"display_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_crm_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"industry_key" varchar(50) DEFAULT 'OTHER' NOT NULL,
	"business_type" varchar(150),
	"business_description" text,
	"products_or_services" text,
	"terminology" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ai_context" text,
	"configuration_version" integer DEFAULT 1 NOT NULL,
	"setup_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_lead_stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"stage_key" varchar(50) NOT NULL,
	"label" varchar(100) NOT NULL,
	"description" text,
	"display_order" integer DEFAULT 0 NOT NULL,
	"colour" varchar(20) DEFAULT '#334155' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_closed" boolean DEFAULT false NOT NULL,
	"outcome" varchar(20) DEFAULT 'OPEN' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_activity_types" ADD CONSTRAINT "workspace_activity_types_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_crm_fields" ADD CONSTRAINT "workspace_crm_fields_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_crm_profiles" ADD CONSTRAINT "workspace_crm_profiles_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_lead_stages" ADD CONSTRAINT "workspace_lead_stages_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_activity_types_ws_key_uidx" ON "workspace_activity_types" USING btree ("workspace_id","activity_key");--> statement-breakpoint
CREATE INDEX "workspace_activity_types_ws_order_idx" ON "workspace_activity_types" USING btree ("workspace_id","display_order");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_crm_fields_ws_entity_key_uidx" ON "workspace_crm_fields" USING btree ("workspace_id","entity_type","field_key");--> statement-breakpoint
CREATE INDEX "workspace_crm_fields_ws_entity_idx" ON "workspace_crm_fields" USING btree ("workspace_id","entity_type","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_crm_profiles_ws_uidx" ON "workspace_crm_profiles" USING btree ("workspace_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_lead_stages_ws_key_uidx" ON "workspace_lead_stages" USING btree ("workspace_id","stage_key");--> statement-breakpoint
CREATE INDEX "workspace_lead_stages_ws_order_idx" ON "workspace_lead_stages" USING btree ("workspace_id","display_order");