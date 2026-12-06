require('dotenv').config();

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { clients, events, orgs, services, users } = require('./models/models');

mongoose.set('strictQuery', false);

function stableObjectId(orgId, key) {
  const hex = crypto
    .createHash('sha256')
    .update(`${orgId.toHexString()}:${key}`)
    .digest('hex')
    .slice(0, 24);
  return new mongoose.Types.ObjectId(hex);
}

async function upsertSample(model, document) {
  await model.updateOne(
    { _id: document._id },
    { $setOnInsert: document },
    { upsert: true, runValidators: true }
  );
}

async function initializeDatabase() {
  const { MONGO_URL, ORG_ID } = process.env;
  if (!MONGO_URL) {
    throw new Error('MONGO_URL must be set in the backend .env file.');
  }
  if (!ORG_ID || !/^[a-f\d]{24}$/i.test(ORG_ID)) {
    throw new Error('ORG_ID must be a 24-character MongoDB ObjectId.');
  }

  const orgId = new mongoose.Types.ObjectId(ORG_ID);
  const accounts = [
    {
      username: process.env.SEED_VIEWER_USERNAME || 'user',
      password: process.env.SEED_VIEWER_PASSWORD || 'user',
      role: 'viewer',
      idKey: 'viewer'
    },
    {
      username: process.env.SEED_EDITOR_USERNAME || 'admin',
      password: process.env.SEED_EDITOR_PASSWORD || 'admin',
      role: 'editor',
      idKey: 'editor'
    }
  ];

  if (
    accounts.some((account) => !account.username || !account.password) ||
    accounts[0].username === accounts[1].username
  ) {
    throw new Error('Seed account usernames must be set and distinct.');
  }

  const clientIds = [
    stableObjectId(orgId, 'sample-client-1'),
    stableObjectId(orgId, 'sample-client-2')
  ];
  const serviceIds = [
    stableObjectId(orgId, 'sample-service-1'),
    stableObjectId(orgId, 'sample-service-2')
  ];

  await mongoose.connect(MONGO_URL);
  try {
    await orgs.updateOne(
      { _id: orgId },
      { $setOnInsert: { _id: orgId, name: 'Community Center' } },
      { upsert: true, runValidators: true }
    );

    for (const account of accounts) {
      await users.findOneAndUpdate(
        { username: account.username, org: orgId },
        {
          $set: {
            password: await bcrypt.hash(account.password, 10),
            role: account.role
          },
          $setOnInsert: {
            _id: stableObjectId(orgId, `user-${account.idKey}`),
            username: account.username,
            org: orgId
          }
        },
        { upsert: true, runValidators: true }
      );
    }

    const sampleClients = [
      {
        _id: clientIds[0],
        firstName: 'Jordan',
        lastName: 'Lee',
        email: 'jordan.lee@example.test',
        phoneNumber: { primary: '555-0101' },
        address: { line1: '100 Main Street', city: 'Sample City', zip: '75001' },
        orgs: [orgId]
      },
      {
        _id: clientIds[1],
        firstName: 'Morgan',
        lastName: 'Patel',
        email: 'morgan.patel@example.test',
        phoneNumber: { primary: '555-0102' },
        address: { line1: '200 Oak Avenue', city: 'Sample City', zip: '75002' },
        orgs: [orgId]
      }
    ];

    const sampleServices = [
      {
        _id: serviceIds[0],
        name: 'Community Food Pantry',
        description: 'Food assistance for local households.',
        status: 'Active',
        org: orgId
      },
      {
        _id: serviceIds[1],
        name: 'Health Screening',
        description: 'Basic community health screening.',
        status: 'Active',
        org: orgId
      }
    ];

    const sampleEvents = [
      {
        _id: stableObjectId(orgId, 'sample-event-1'),
        org: orgId,
        name: 'Community Resource Fair',
        services: serviceIds,
        date: new Date('2030-06-15T10:00:00.000Z'),
        address: { line1: '100 Main Street', city: 'Sample City', zip: '75001' },
        description: 'A sample event connecting residents with local services.',
        attendees: [clientIds[0]]
      },
      {
        _id: stableObjectId(orgId, 'sample-event-2'),
        org: orgId,
        name: 'Nutrition Workshop',
        services: [serviceIds[0]],
        date: new Date('2030-07-10T14:00:00.000Z'),
        address: { line1: '200 Oak Avenue', city: 'Sample City', zip: '75002' },
        description: 'A sample workshop about healthy meal planning.',
        attendees: []
      }
    ];

    for (const document of sampleClients) {
      await upsertSample(clients, document);
    }
    for (const document of sampleServices) {
      await upsertSample(services, document);
    }
    for (const document of sampleEvents) {
      await upsertSample(events, document);
    }

    console.log('Database initialization complete.');
    console.log('Organization: configured ORG_ID (Community Center)');
    console.log('Accounts: user (viewer), admin (editor)');
    console.log('Sample data: 2 clients, 2 services, 2 events, 1 event registration.');
  } finally {
    await mongoose.disconnect();
  }
}

initializeDatabase().catch((error) => {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
});
