
const path = require('path');
const fs = require('fs');

require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const { PrismaClient } = require('../generated/prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const certificatePath = path.join(
  __dirname,
  '../../certs/global-bundle.pem'
);

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    ca: fs.readFileSync(certificatePath, 'utf8'),
    rejectUnauthorized: true
  }
});

module.exports = new PrismaClient({ adapter });
