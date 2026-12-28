// Prints the unique indexes of every collection (no data, no secrets).
// Run from the server folder:  node scripts/list-indexes.mjs
import 'dotenv/config';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
console.log('database:', mongoose.connection.name);

for (const c of await db.listCollections().toArray()) {
  const unique = (await db.collection(c.name).indexes())
    .filter((i) => i.unique)
    .map((i) => `${i.name} ${JSON.stringify(i.key)}${i.sparse ? ' sparse' : ''}${i.partialFilterExpression ? ' partial' : ''}`);
  console.log(c.name.padEnd(20), unique.length ? unique.join(' | ') : '-');
}

await mongoose.disconnect();
