import request from 'supertest';
import mysql from 'mysql';
import { jest } from '@jest/globals';

let app;

describe('Mai - Events routes', () => {
  let queryMock;
  let endMock;

  beforeEach(async () => {
    queryMock = jest.fn();
    endMock = jest.fn();

    // mock DB connection using a mock function, so we control results and track calls
    mysql.createConnection = jest.fn(() => ({
      query: queryMock,
      end: endMock,
    }));

    // load app after mocks are set up
    const mod = await import('../server.js');
    app = mod.app;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/events returns events (happy path)', async () => {
    const fakeRows = [{ event_id: 1, title: 'Hackathon', is_full: false, registered_count: 0 }];

    queryMock.mockImplementation((sql, cb) => cb(null, fakeRows));

    const res = await request(app).get('/api/events');

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(fakeRows);

    // lecture-style: verify how mocks were called
    expect(mysql.createConnection.mock.calls.length).toBe(1);
    expect(queryMock.mock.calls.length).toBe(1);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/events returns 500 when DB errors', async () => {
    queryMock.mockImplementation((sql, cb) => cb(new Error('DB error'), null));

    const res = await request(app).get('/api/events');

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'Failed to retrieve events' });

    expect(queryMock.mock.calls.length).toBe(1);
  });

  test('GET /api/events/region?region=All does not filter (edge case)', async () => {
    const fakeRows = [{ event_id: 2, title: 'Club Fair' }];

    queryMock.mockImplementation((sql, values, cb) => cb(null, fakeRows));

    const res = await request(app).get('/api/events/region?region=All');

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(fakeRows);

    // second arg should be []
    expect(queryMock.mock.calls[0][1]).toEqual([]);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/events/region returns 500 on DB error', async () => {
    queryMock.mockImplementation((sql, values, cb) => cb(new Error('DB error'), null));

    const res = await request(app).get('/api/events/region?region=Waterloo');

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'Could not get events' });

    expect(queryMock.mock.calls.length).toBe(1);
    expect(endMock.mock.calls.length).toBe(1);
  });
});