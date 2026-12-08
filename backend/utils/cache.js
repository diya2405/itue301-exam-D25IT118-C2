const NodeCache = require('node-cache');

// 60-second TTL for frequently read doctor listings
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

const CACHE_KEYS = {
  DOCTORS_ALL: 'doctors:all',
};

module.exports = { cache, CACHE_KEYS };
