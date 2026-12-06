const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const withOrg = require('../auth/withOrg');
const { clients, events, services } = require('../models/models');

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function eventNotFound(res) {
  return res.status(404).json({ message: 'Event not found' });
}

function clientNotFound(res) {
  return res.status(404).json({ message: 'Client not found' });
}

async function servicesBelongToOrg(serviceIds, req) {
  if (!Array.isArray(serviceIds)) return false;
  const uniqueIds = [...new Set(serviceIds.map((id) => id.toString()))];
  if (uniqueIds.some((id) => !isValidId(id))) return false;
  if (!uniqueIds.length) return true;

  const records = await services.find(
    withOrg({ _id: { $in: uniqueIds } }, req)
  );
  return records.length === uniqueIds.length;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const data = await events.find(withOrg({}, req)).sort({ date: -1 });
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return eventNotFound(res);
    const data = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!data) return eventNotFound(res);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  const query = {};
  switch (req.query.searchBy) {
    case 'name':
      query.name = { $regex: req.query.name || '', $options: 'i' };
      break;
    case 'date':
      query.date = req.query.eventDate;
      break;
    default:
      return res.status(400).json({ message: 'Invalid searchBy' });
  }

  try {
    const data = await events.find(withOrg(query, req));
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/client/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return clientNotFound(res);
    const client = await clients.findOne(
      withOrg({ _id: req.params.id }, req, 'orgs')
    );
    if (!client) return clientNotFound(res);

    const data = await events.find(withOrg({ attendees: req.params.id }, req));
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get(
  '/client/:id/not-registered',
  requireAuth,
  async (req, res, next) => {
    try {
      if (!isValidId(req.params.id)) return clientNotFound(res);
      const client = await clients.findOne(
        withOrg({ _id: req.params.id }, req, 'orgs')
      );
      if (!client) return clientNotFound(res);

      const data = await events.find(
        withOrg({ attendees: { $nin: [req.params.id] } }, req)
      );
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/attendees/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return eventNotFound(res);
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) return eventNotFound(res);

    const data = await clients.find(
      withOrg({ _id: { $in: event.attendees } }, req, 'orgs')
    );
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/service/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Service not found' });
    }
    const service = await services.findOne(
      withOrg({ _id: req.params.id }, req)
    );
    if (!service) {
      return res.status(404).json({ message: 'Service not found' });
    }

    const data = await events
      .find(withOrg({ services: req.params.id }, req))
      .select({ _id: 1, name: 1, date: 1, 'address.line1': 1 })
      .lean();
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const eventData = { ...req.body, org: req.user.orgId, attendees: [] };
    delete eventData._id;
    if (!(await servicesBelongToOrg(eventData.services || [], req))) {
      return res.status(404).json({ message: 'Service not found' });
    }
    const data = await events.create(eventData);
    return res.status(201).json(data);
  } catch (error) {
    return next(error);
  }
});

router.put(
  '/update/:id',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      if (!isValidId(req.params.id)) return eventNotFound(res);
      const updates = { ...req.body };
      delete updates._id;
      delete updates.org;
      delete updates.attendees;
      if (
        updates.services &&
        !(await servicesBelongToOrg(updates.services, req))
      ) {
        return res.status(404).json({ message: 'Service not found' });
      }

      const data = await events.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req),
        { $set: updates },
        { new: true, runValidators: true }
      );
      if (!data) return eventNotFound(res);
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  }
);

router.put(
  '/register',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      const { event: eventId, client: clientId } = req.query;
      if (!isValidId(eventId) || !isValidId(clientId)) {
        return res.status(404).json({ message: 'Event or client not found' });
      }

      const [event, client] = await Promise.all([
        events.findOne(withOrg({ _id: eventId }, req)),
        clients.findOne(withOrg({ _id: clientId }, req, 'orgs'))
      ]);
      if (!event || !client) {
        return res.status(404).json({ message: 'Event or client not found' });
      }

      const updated = await events.findOneAndUpdate(
        withOrg({ _id: eventId, attendees: { $ne: clientId } }, req),
        { $addToSet: { attendees: clientId } },
        { new: true, runValidators: true }
      );
      if (updated) return res.json(updated);

      const currentEvent = await events.findOne(withOrg({ _id: eventId }, req));
      if (!currentEvent) {
        return res.status(404).json({ message: 'Event or client not found' });
      }
      return res.status(200).json({ message: 'Already registered' });
    } catch (error) {
      return next(error);
    }
  }
);

router.put(
  '/deregister',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      const { event: eventId, client: clientId } = req.query;
      if (!isValidId(eventId) || !isValidId(clientId)) {
        return res.status(404).json({ message: 'Event or client not found' });
      }

      const [event, client] = await Promise.all([
        events.findOne(withOrg({ _id: eventId }, req)),
        clients.findOne(withOrg({ _id: clientId }, req, 'orgs'))
      ]);
      if (!event || !client) {
        return res.status(404).json({ message: 'Event or client not found' });
      }

      const updated = await events.findOneAndUpdate(
        withOrg({ _id: eventId, attendees: clientId }, req),
        { $pull: { attendees: clientId } },
        { new: true, runValidators: true }
      );
      if (updated) return res.json(updated);
      return res.status(200).json({ message: 'Not registered' });
    } catch (error) {
      return next(error);
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      if (!isValidId(req.params.id)) return eventNotFound(res);
      const event = await events.findOne(withOrg({ _id: req.params.id }, req));
      if (!event) return eventNotFound(res);
      if (event.attendees.length) {
        return res.status(400).json({
          message: "Event has attendees and can't be deleted."
        });
      }

      const deleted = await events.findOneAndDelete(
        withOrg({ _id: req.params.id }, req)
      );
      if (!deleted) return eventNotFound(res);
      return res.json({ message: 'Event deleted successfully' });
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/attendance', requireAuth, async (req, res, next) => {
  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

  try {
    const data = await events
      .find(withOrg({ date: { $gte: twoMonthsAgo } }, req))
      .sort({ date: 1 });
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
