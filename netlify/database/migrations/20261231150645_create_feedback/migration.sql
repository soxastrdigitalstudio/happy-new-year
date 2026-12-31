CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY,
	"name" varchar(80) NOT NULL,
	"message" varchar(2000) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
