const mongoose = require('mongoose');

function withOrg(filter, req, field = 'org') {
  const orgId = req.user && req.user.orgId;
  if (!orgId) {
    throw new Error('Authenticated organization is required');
  }

  return {
    $and: [filter || {}, { [field]: new mongoose.Types.ObjectId(orgId) }]
  };
}

module.exports = withOrg;
