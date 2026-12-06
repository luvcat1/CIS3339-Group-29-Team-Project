require('dotenv').config();

const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { orgs, users } = require('./models/models');

const accounts = [
  { username: 'admin', password: 'admin', role: 'editor' },
  { username: 'user', password: 'user', role: 'viewer' }
];

async function seedDemoUsers() {
  const { MONGO_URL, ORG_ID } = process.env;
  if (!MONGO_URL || !ORG_ID) {
    throw new Error('MONGO_URL and ORG_ID must be set in the backend .env file.');
  }

  await mongoose.connect(MONGO_URL);
  try {
    const org = await orgs.findById(ORG_ID).select('_id').lean();
    if (!org) {
      throw new Error(`Organization ${ORG_ID} was not found in the org collection.`);
    }

    for (const account of accounts) {
      await users.findOneAndUpdate(
        { username: account.username, org: org._id },
        {
          $set: {
            password: await bcrypt.hash(account.password, 10),
            role: account.role
          },
          $setOnInsert: {
            _id: new mongoose.Types.ObjectId(),
            username: account.username,
            org: org._id
          }
        },
        { upsert: true, runValidators: true }
      );
    }

    console.log('Demo accounts are ready: admin (editor) and user (viewer).');
  } finally {
    await mongoose.disconnect();
  }
}

seedDemoUsers().catch((error) => {
  console.error('Unable to seed demo accounts:', error.message);
  process.exitCode = 1;
});
