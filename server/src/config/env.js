
const { z } = require('zod');
const dotenv = require('dotenv');

dotenv.config({ quiet: true });

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  MONGODB_URI: z.string().min(1),
  MONGODB_TEST_URI: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('2h'),
  PICKUP_CODE_SECRET: z.string().min(32),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173')
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.issues.map(({ path, message }) => ({
      field: path.join('.'),
      message
    }))
  );

  process.exit(1);
}

const env = {
  port: parsed.data.PORT,
  node_env: parsed.data.NODE_ENV,
  mongo_uri: parsed.data.MONGODB_URI,
  mongo_test_uri: parsed.data.MONGODB_TEST_URI,
  jwt_secret: parsed.data.JWT_SECRET,
  jwt_expires_in: parsed.data.JWT_EXPIRES_IN,
  pickup_code_secret: parsed.data.PICKUP_CODE_SECRET,
  client_origin: parsed.data.CLIENT_ORIGIN
};

module.exports = env;
