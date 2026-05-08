import request from 'supertest';
import mysql from 'mysql';
import { jest } from '@jest/globals';

let app;

describe('Bookmark routes', () => {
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

  test('POST /api/bookmarks saves bookmark successfully (happy path)', async () => {
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 3 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, []))
      .mockImplementationOnce((sql, values, cb) => cb(null, { insertId: 12 }));

    const res = await request(app)
      .post('/api/bookmarks')
      .send({
        email: 'mperera@uwaterloo.ca',
        event_id: 7
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Bookmark saved' });

    expect(queryMock.mock.calls.length).toBe(3);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('POST /api/bookmarks returns existing message if bookmark already exists', async () => {
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 3 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ activity_id: 10 }]));

    const res = await request(app)
      .post('/api/bookmarks')
      .send({
        email: 'mperera@uwaterloo.ca',
        event_id: 7
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Bookmark already exists' });

    expect(queryMock.mock.calls.length).toBe(2);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('POST /api/bookmarks returns 400 when email or event_id is missing', async () => {
    const res = await request(app)
      .post('/api/bookmarks')
      .send({
        email: '',
        event_id: 7
      });

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Missing email or event_id' });

    expect(queryMock.mock.calls.length).toBe(0);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/bookmarks/:email returns bookmarked events (happy path)', async () => {
    const fakeRows = [
      {
        event_id: 1,
        title: 'Hackathon',
        description: 'Coding event',
        event_date: '2026-03-10',
        event_time: '18:00',
        end_date: '2026-03-10',
        end_time: '21:00',
        location: 'UW Campus',
        university: 'UW',
        region: 'Waterloo'
      },
      {
        event_id: 2,
        title: 'Networking Night',
        description: 'Meet recruiters',
        event_date: '2026-03-12',
        event_time: '19:00',
        end_date: '2026-03-12',
        end_time: '21:00',
        location: 'Laurier',
        university: 'Laurier',
        region: 'Waterloo'
      }
    ];

    queryMock.mockImplementation((sql, values, cb) => cb(null, fakeRows));

    const res = await request(app).get('/api/bookmarks/mperera@uwaterloo.ca');

    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body[0].title).toBe('Hackathon');

    expect(queryMock.mock.calls.length).toBe(1);
    expect(queryMock.mock.calls[0][1]).toEqual(['mperera@uwaterloo.ca']);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('DELETE /api/bookmarks removes bookmark successfully', async () => {
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 3 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }));

    const res = await request(app)
      .delete('/api/bookmarks')
      .send({
        email: 'mperera@uwaterloo.ca',
        event_id: 7
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Bookmark removed' });

    expect(queryMock.mock.calls.length).toBe(2);
    expect(endMock.mock.calls.length).toBe(1);
  });
});