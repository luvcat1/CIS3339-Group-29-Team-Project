const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const withOrg = require('../auth/withOrg');
const { clients, events } = require('../models/models');

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function clientNotFound(res) {
  return res.status(404).json({ message: 'Client not found' });
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const data = await clients.find(withOrg({}, req, 'orgs'));
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return clientNotFound(res);
    const data = await clients.findOne(
      withOrg({ _id: req.params.id }, req, 'orgs')
    );
    if (!data) return clientNotFound(res);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  const query = {};
  const regexOptions = 'i';

  switch (req.query.searchBy) {
    case 'name':
      if (req.query.firstName) {
        query.firstName = {
          $regex: req.query.firstName,
          $options: regexOptions
        };
      }
      if (req.query.lastName) {
        query.lastName = { $regex: req.query.lastName, $options: regexOptions };
      }
      break;
    case 'number':
      if (req.query.phoneNumber) {
        query['phoneNumber.primary'] = {
          $regex: req.query.phoneNumber,
          $options: regexOptions
        };
      }
      break;
    default:
      return res.status(400).json({ message: 'Invalid searchBy' });
  }

  try {
    const data = await clients.find(withOrg(query, req, 'orgs'));
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const clientData = { ...req.body, orgs: [req.user.orgId] };
    delete clientData._id;
    const data = await clients.create(clientData);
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
      if (!isValidId(req.params.id)) return clientNotFound(res);
      const updates = { ...req.body };
      delete updates._id;
      delete updates.orgs;

      const data = await clients.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req, 'orgs'),
        { $set: updates },
        { new: true, runValidators: true }
      );
      if (!data) return clientNotFound(res);
      return res.json(data);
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
      if (!isValidId(req.params.id)) return clientNotFound(res);
      const scope = withOrg({ _id: req.params.id }, req, 'orgs');
      const client = await clients.findOne(scope);
      if (!client) return clientNotFound(res);

      const registration = await events.findOne(
        withOrg({ attendees: req.params.id }, req)
      );
      if (registration) {
        return res.status(406).json({
          message: "Client is signed up for events and can't be deleted."
        });
      }

      const otherOrganizations = client.orgs.filter(
        (orgId) => orgId.toString() !== req.user.orgId
      );
      if (otherOrganizations.length) {
        await clients.updateOne(scope, { $pull: { orgs: req.user.orgId } });
      } else {
        await clients.deleteOne(scope);
      }
      return res.json({ message: 'Client deleted successfully' });
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/byzip', requireAuth, async (req, res, next) => {
  try {
    const data = await clients.aggregate([
      {
        $match: withOrg(
          { 'address.zip': { $exists: true, $ne: '' } },
          req,
          'orgs'
        )
      },
      {
        $group: {
          _id: '$address.zip',
          count: { $sum: 1 }
        }
      }
    ]);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
