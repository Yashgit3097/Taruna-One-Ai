ALTER TABLE "quotation_items" ADD COLUMN "pricing_model" varchar(30) DEFAULT 'PER_UNIT' NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_items" ADD COLUMN "billing_period" varchar(30);--> statement-breakpoint
ALTER TABLE "quotation_items" ADD COLUMN "duration_value" numeric(12, 3);--> statement-breakpoint
ALTER TABLE "quotation_items" ADD COLUMN "percentage_base" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "quotation_items" ADD COLUMN "pricing_metadata" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_crm_profiles" ADD COLUMN "pricing_config" jsonb DEFAULT '{}'::jsonb NOT NULL;