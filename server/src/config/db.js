const mongoose = require('mongoose');
const env = require('./env');

let connection;

async function connectDb() {
  const uri = env.node_env === 'test' ? env.mongo_test_uri || env.mongo_uri : env.mongo_uri;
  connection = await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  return connection;
}

function getDb() {
  return connection;
}

function isConnected() {
  return connection ? connection.connection.readyState === 1 : false;
}

module.exports = { connectDb, getDb, isConnected };
