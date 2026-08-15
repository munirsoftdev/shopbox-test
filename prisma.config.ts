import "dotenv/config";
import { defineConfig } from "prisma/config";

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
