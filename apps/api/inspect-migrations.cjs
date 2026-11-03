const { PrismaClient } = require("@prisma/client");

const db = new PrismaClient();

async function main() {
  const migrations = await db.$queryRaw`
    SELECT migration_name, checksum, finished_at
    FROM "_prisma_migrations"
    ORDER BY started_at
  `;

  const tables = await db.$queryRaw`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;

  console.log("\n--- MIGRATION HISTORY ---");
  console.log(JSON.stringify(migrations, null, 2));

  console.log("\n--- DATABASE TABLES ---");
  console.log(JSON.stringify(tables, null, 2));
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
