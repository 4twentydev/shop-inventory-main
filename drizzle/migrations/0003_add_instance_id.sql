ALTER TABLE "parts" ADD COLUMN "instance_id" text;--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_instance_id_unique" UNIQUE("instance_id");
