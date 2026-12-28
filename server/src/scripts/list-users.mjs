// Prints which database you are connected to and the stored users (emails are masked).
// Run from the server folder:  node scripts/list-users.mjs
import 'dotenv/config';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGODB_URI);
const users = mongoose.connection.db.collection('users');

console.log('database:', mongoose.connection.name, '| users:', await users.countDocuments());

const rows = await users
  .find({}, { projection: { email: 1, emailVerified: 1, createdAt: 1 } })
  .limit(20)
  .toArray();

for (const u of rows) {
  const email = String(u.email ?? '');
  console.log(
    JSON.stringify({
      email: email.replace(/^(.).*(@.*)$/, '$1***$2'),
      length: email.length,
      type: typeof u.email,
      verified: u.emailVerified,
      createdAt: u.createdAt,
    }),
  );
}

await mongoose.disconnect();
