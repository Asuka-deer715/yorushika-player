const assert = require('node:assert/strict');
const { version } = require('../package.json');

assert.match(version, /^\d+\.\d+\.\d+$/);
assert.equal(process.env.TAG, 'v' + version, 'Release tag must match package.json');
