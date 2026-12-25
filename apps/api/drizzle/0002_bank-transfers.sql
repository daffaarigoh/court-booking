ALTER TABLE "payments" ADD COLUMN "submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "checkout_url" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "bank_name" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "bank_account" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "bank_holder" text;