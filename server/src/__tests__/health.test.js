const request = require('supertest');
const app = require('../app');

describe('Health endpoint', () => {
  it('returns 200 ok:true', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});