import request from 'supertest';
import mysql from 'mysql';
import { jest } from '@jest/globals';

let app;

describe('Mitchell - Event detail + university routes', () => {
  let queryMock;
  let endMock;

  beforeEach(async () => {
    queryMock = jest.fn();
    endMock = jest.fn();

    mysql.createConnection = jest.fn(() => ({
      query: queryMock,
      end: endMock,
    }));

    const mod = await import('../server.js');
    app = mod.app;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/event/:id returns event + tags array (happy path)', async () => {
    const fakeRow = {
      event_id: 7,
      title: 'Study Session',
      tags: 'free,quiet',
      organizer_name: 'Alex',
      university: 'UW',
      description: '',
      event_date: '2026-03-01',
      event_time: '10:00',
      end_date: '2026-03-01',
      end_time: '11:00',
      location: 'Library'
    };

    queryMock.mockImplementation((sql, values, cb) => cb(null, [fakeRow]));

    const res = await request(app).get('/api/event/7');

    expect(res.statusCode).toBe(200);
    expect(res.body.event_id).toBe(7);
    expect(res.body.tags).toEqual(['free', 'quiet']);

    expect(queryMock.mock.calls.length).toBe(1);
    expect(queryMock.mock.calls[0][1]).toEqual(['7']);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/event/:id returns 404 when not found (empty state)', async () => {
    queryMock.mockImplementation((sql, values, cb) => cb(null, []));

    const res = await request(app).get('/api/event/999');

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ error: 'Event not found' });

    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/event/:id returns 500 when DB errors', async () => {
    queryMock.mockImplementation((sql, values, cb) => cb(new Error('DB error'), null));

    const res = await request(app).get('/api/event/5');

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'Server error' });

    expect(endMock.mock.calls.length).toBe(1);
  });

  test('POST /api/events/university returns [] when universities is empty (edge case)', async () => {
    const res = await request(app)
      .post('/api/events/university')
      .send({ universities: [] });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual([]);

    expect(queryMock.mock.calls.length).toBe(0);
    expect(endMock.mock.calls.length).toBe(1);
  });
});