require('dotenv').config();

const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const { clients, events, orgs, services } = require('../models/models');
const clientsRouter = require('../routes/clients');
const eventsRouter = require('../routes/events');
const servicesRouter = require('../routes/services');

const missingConfiguration = !process.env.MONGO_URL || !process.env.JWT_SECRET;

test(
  'enforces organization isolation and event registration rules',
  {
    skip: missingConfiguration && 'Set MONGO_URL and JWT_SECRET in backend/.env'
  },
  async () => {
    const orgA = new mongoose.Types.ObjectId();
    const orgB = new mongoose.Types.ObjectId();
    const clientAId = new mongoose.Types.ObjectId();
    const clientA2Id = new mongoose.Types.ObjectId();
    const clientBId = new mongoose.Types.ObjectId();
    const eventAId = new mongoose.Types.ObjectId();
    const eventBId = new mongoose.Types.ObjectId();
    const serviceAId = new mongoose.Types.ObjectId();
    const serviceBId = new mongoose.Types.ObjectId();
    const createdClientIds = [];
    const createdEventIds = [];
    const createdServiceIds = [];
    let server;

    try {
      await mongoose.connect(process.env.MONGO_URL);
      await orgs.create([
        { _id: orgA, name: 'Temporary isolation test A' },
        { _id: orgB, name: 'Temporary isolation test B' }
      ]);
      await clients.create([
        {
          _id: clientAId,
          firstName: 'Test',
          lastName: 'A',
          phoneNumber: { primary: '555-0191' },
          address: { city: 'Test City', zip: '75001' },
          orgs: [orgA]
        },
        {
          _id: clientA2Id,
          firstName: 'Test',
          lastName: 'A2',
          phoneNumber: { primary: '555-0192' },
          address: { city: 'Test City', zip: '75001' },
          orgs: [orgA]
        },
        {
          _id: clientBId,
          firstName: 'Test',
          lastName: 'B',
          phoneNumber: { primary: '555-0193' },
          address: { city: 'Test City', zip: '99999' },
          orgs: [orgB]
        }
      ]);
      await services.create([
        { _id: serviceAId, name: 'Test Service A', org: orgA },
        { _id: serviceBId, name: 'Test Service B', org: orgB }
      ]);
      await events.create([
        {
          _id: eventAId,
          org: orgA,
          name: 'Test Event A',
          date: new Date('2030-01-01T10:00:00.000Z'),
          attendees: []
        },
        {
          _id: eventBId,
          org: orgB,
          name: 'Test Event B',
          date: new Date('2030-01-02T10:00:00.000Z'),
          attendees: []
        }
      ]);

      const app = express();
      app.use(express.json());
      app.use('/clients', clientsRouter);
      app.use('/events', eventsRouter);
      app.use('/services', servicesRouter);
      app.use((error, req, res, next) => {
        res.status(500).json({ message: error.message });
      });
      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

      const baseUrl = `http://127.0.0.1:${server.address().port}`;
      const editorToken = jwt.sign(
        { orgId: orgA.toString(), role: 'editor' },
        process.env.JWT_SECRET
      );
      const viewerToken = jwt.sign(
        { orgId: orgA.toString(), role: 'viewer' },
        process.env.JWT_SECRET
      );

      async function request(
        path,
        { method = 'GET', token = editorToken, body } = {}
      ) {
        const response = await fetch(`${baseUrl}${path}`, {
          method,
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'Content-Type': 'application/json'
          },
          body: body === undefined ? undefined : JSON.stringify(body)
        });
        const text = await response.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
        return { status: response.status, data };
      }

      assert.equal((await request('/clients', { token: null })).status, 401);
      const clientList = await request('/clients');
      assert.equal(clientList.status, 200);
      assert.equal(
        clientList.data.some((client) => client._id === clientBId.toString()),
        false
      );
      const clientZipData = await request('/clients/byzip');
      assert.deepEqual(clientZipData.data, [{ _id: '75001', count: 2 }]);
      const eventList = await request('/events');
      assert.equal(
        eventList.data.some((event) => event._id === eventBId.toString()),
        false
      );
      const serviceList = await request('/services');
      assert.equal(
        serviceList.data.some(
          (service) => service._id === serviceBId.toString()
        ),
        false
      );

      assert.equal((await request(`/clients/id/${clientBId}`)).status, 404);
      assert.equal(
        (
          await request(`/clients/update/${clientBId}`, {
            method: 'PUT',
            body: { firstName: 'Tampered' }
          })
        ).status,
        404
      );
      assert.equal((await request(`/events/id/${eventBId}`)).status, 404);
      assert.equal(
        (
          await request(`/events/update/${eventBId}`, {
            method: 'PUT',
            body: { name: 'Tampered' }
          })
        ).status,
        404
      );
      assert.equal((await request(`/services/id/${serviceBId}`)).status, 404);
      assert.equal(
        (
          await request(`/services/update/${serviceBId}`, {
            method: 'PUT',
            body: { name: 'Tampered' }
          })
        ).status,
        404
      );
      assert.equal((await clients.findById(clientBId)).firstName, 'Test');
      assert.equal((await events.findById(eventBId)).name, 'Test Event B');
      assert.equal(
        (await services.findById(serviceBId)).name,
        'Test Service B'
      );

      assert.equal(
        (
          await request(
            `/events/register?event=${eventAId}&client=${clientBId}`,
            {
              method: 'PUT'
            }
          )
        ).status,
        404
      );
      assert.equal(
        (
          await request(
            `/events/register?event=${eventBId}&client=${clientAId}`,
            {
              method: 'PUT'
            }
          )
        ).status,
        404
      );

      const firstRegistration = await request(
        `/events/register?event=${eventAId}&client=${clientAId}`,
        { method: 'PUT' }
      );
      assert.equal(firstRegistration.status, 200);
      assert.equal(firstRegistration.data.attendees.length, 1);

      const duplicateRegistration = await request(
        `/events/register?event=${eventAId}&client=${clientAId}`,
        { method: 'PUT' }
      );
      assert.equal(duplicateRegistration.status, 200);
      assert.deepEqual(duplicateRegistration.data, {
        message: 'Already registered'
      });
      assert.equal((await events.findById(eventAId)).attendees.length, 1);

      const missingRegistration = await request(
        `/events/deregister?event=${eventAId}&client=${clientA2Id}`,
        { method: 'PUT' }
      );
      assert.equal(missingRegistration.status, 200);
      assert.deepEqual(missingRegistration.data, { message: 'Not registered' });

      const viewerMutation = await request(
        `/events/register?event=${eventAId}&client=${clientA2Id}`,
        { method: 'PUT', token: viewerToken }
      );
      assert.equal(viewerMutation.status, 403);

      const createdClient = await request('/clients', {
        method: 'POST',
        body: {
          firstName: 'Token',
          lastName: 'Organization',
          phoneNumber: { primary: '555-0194' },
          address: { city: 'Test City' },
          orgs: [orgB.toString()]
        }
      });
      assert.equal(createdClient.status, 201);
      createdClientIds.push(createdClient.data._id);
      assert.deepEqual(
        createdClient.data.orgs.map((id) => id.toString()),
        [orgA.toString()]
      );

      const createdService = await request('/services', {
        method: 'POST',
        body: { name: 'Token Organization Service', org: orgB.toString() }
      });
      assert.equal(createdService.status, 201);
      createdServiceIds.push(createdService.data._id);
      assert.equal(createdService.data.org, orgA.toString());

      const createdEvent = await request('/events', {
        method: 'POST',
        body: {
          name: 'Token Organization Event',
          date: '2030-02-01T10:00:00.000Z',
          org: orgB.toString(),
          attendees: [clientBId.toString()]
        }
      });
      assert.equal(createdEvent.status, 201);
      createdEventIds.push(createdEvent.data._id);
      assert.equal(createdEvent.data.org, orgA.toString());
      assert.deepEqual(createdEvent.data.attendees, []);
    } finally {
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      if (mongoose.connection.readyState) {
        await Promise.all([
          events.deleteMany({
            _id: { $in: [eventAId, eventBId, ...createdEventIds] }
          }),
          clients.deleteMany({
            _id: {
              $in: [clientAId, clientA2Id, clientBId, ...createdClientIds]
            }
          }),
          services.deleteMany({
            _id: { $in: [serviceAId, serviceBId, ...createdServiceIds] }
          }),
          orgs.deleteMany({ _id: { $in: [orgA, orgB] } })
        ]);
        await mongoose.disconnect();
      }
    }
  }
);
