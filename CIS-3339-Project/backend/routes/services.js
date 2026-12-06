const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const withOrg = require('../auth/withOrg');
const { events, services } = require('../models/models');

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function serviceNotFound(res) {
  return res.status(404).json({ message: 'Service not found' });
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const data = await services.find(withOrg({}, req)).sort({ updatedAt: -1 });
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return serviceNotFound(res);
    const data = await services.findOne(withOrg({ _id: req.params.id }, req));
    if (!data) return serviceNotFound(res);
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
    case 'description':
      query.description = {
        $regex: req.query.description || '',
        $options: 'i'
      };
      break;
    default:
      return res.status(400).json({ message: 'Invalid searchBy' });
  }

  try {
    const data = await services.find(withOrg(query, req));
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const serviceData = { ...req.body, org: req.user.orgId };
    delete serviceData._id;
    const data = await services.create(serviceData);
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
      if (!isValidId(req.params.id)) return serviceNotFound(res);
      const updates = { ...req.body };
      delete updates._id;
      delete updates.org;

      const data = await services.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req),
        { $set: updates },
        { new: true, runValidators: true }
      );
      if (!data) return serviceNotFound(res);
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
      if (!isValidId(req.params.id)) return serviceNotFound(res);
      const scope = withOrg({ _id: req.params.id }, req);
      const service = await services.findOne(scope);
      if (!service) return serviceNotFound(res);

      const serviceEvents = await events.findOne(
        withOrg({ services: req.params.id }, req)
      );
      if (serviceEvents) {
        return res.status(400).json({
          message:
            'Service can not be deleted since it is being used by events.'
        });
      }

      const deleted = await services.findOneAndDelete(scope);
      if (!deleted) return serviceNotFound(res);
      return res.json({ message: 'Service deleted successfully' });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
