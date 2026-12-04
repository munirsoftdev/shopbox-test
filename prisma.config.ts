import "dotenv/config";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // 🟢 FIXED: Fallback added to guarantee a string string definition is loaded 
    url: process.env.DATABASE_URL || "mongodb://localhost:27017/shopbox",
  },
});
