/* global db */
const appUsername = process.env.MONGO_APP_USERNAME;
const appPassword = process.env.MONGO_APP_PASSWORD;
if (!appUsername || !appPassword) throw new Error('MONGO_APP_USERNAME and MONGO_APP_PASSWORD are required.');
db.getSiblingDB('apex_himalaya').createUser({
  user: appUsername,
  pwd: appPassword,
  roles: [{ role: 'readWrite', db: 'apex_himalaya' }],
});
