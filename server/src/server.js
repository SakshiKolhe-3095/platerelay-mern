require('dotenv').config();
const env = require('./config/env');
const db = require('./config/db');
const app = require('./app');

const PORT = env.port || process.env.PORT || 5000;

async function start() {
  try {
    await db.connectDb();
    console.log(`MongoDB connected: ${env.node_env}`);
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

start();
