require('dotenv').config();
const prisma = require('./src/lib/prisma');

prisma.property.deleteMany({})
  .then((result) => {
    console.log(`✅ Deleted ${result.count} properties from Neon`);
  })
  .catch((e) => {
    console.error('❌ Error:', e.message);
  })
  .finally(() => prisma.$disconnect());