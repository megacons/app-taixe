/**
 * Chạy 1 lần để xóa unique index cũ trên material_name
 * node src/scripts/drop-material-unique-index.js
 */
require('dotenv').config();
const mongoose = require('mongoose');

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const col = db.collection('materials');

  try {
    await col.dropIndex('material_name_1');
    console.log('✅ Dropped index material_name_1');
  } catch (e) {
    console.log('⚠️  Index not found or already dropped:', e.message);
  }

  try {
    await col.dropIndex('code_1');
    console.log('✅ Dropped index code_1');
  } catch (e) {
    console.log('⚠️  Index code_1 not found:', e.message);
  }

  await mongoose.disconnect();
  console.log('Done.');
}

main().catch(console.error);
