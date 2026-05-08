import request from 'supertest';
import mysql from 'mysql';
import { jest } from '@jest/globals';

let app;

describe('Organizer event routes', () => {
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

  test('POST /api/pending-events submits organizer event successfully without tags', async () => {
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5, role: 'organizer' }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { insertId: 21 }));

    const res = await request(app)
      .post('/api/pending-events')
      .send({
        email: 'organizer@uwaterloo.ca',
        title: 'Tech Talk',
        description: 'A cool event',
        event_date: '2026-04-10',
        event_time: '18:00:00',
        end_date: null,
        end_time: null,
        location: 'E7',
        university: 'UW',
        region: 'Waterloo',
        capacity: 50,
        tag_ids: []
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Event submitted successfully' });

    expect(queryMock.mock.calls.length).toBe(2);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('POST /api/pending-events submits organizer event successfully with tags', async () => {
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5, role: 'organizer' }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { insertId: 21 }))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 2 }));

    const res = await request(app)
      .post('/api/pending-events')
      .send({
        email: 'organizer@uwaterloo.ca',
        title: 'Workshop',
        description: 'Resume workshop',
        event_date: '2026-04-12',
        event_time: '17:00:00',
        end_date: null,
        end_time: null,
        location: 'RCH 101',
        university: 'UW',
        region: 'Waterloo',
        capacity: 40,
        tag_ids: [1, 2]
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Event submitted successfully' });

    expect(queryMock.mock.calls.length).toBe(3);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('POST /api/pending-events returns 400 when required fields are missing', async () => {
    const res = await request(app)
      .post('/api/pending-events')
      .send({
        email: 'organizer@uwaterloo.ca',
        title: '',
        description: '',
        event_date: '',
        event_time: '',
        location: '',
        university: '',
        region: ''
      });

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Missing required fields' });

    expect(queryMock.mock.calls.length).toBe(0);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('POST /api/pending-events returns 403 when user is not an organizer', async () => {
    queryMock.mockImplementationOnce((sql, values, cb) =>
      cb(null, [{ user_id: 8, role: 'student' }])
    );

    const res = await request(app)
      .post('/api/pending-events')
      .send({
        email: 'student@uwaterloo.ca',
        title: 'Bad Submit',
        description: 'Should fail',
        event_date: '2026-04-15',
        event_time: '16:00:00',
        end_date: null,
        end_time: null,
        location: 'DC',
        university: 'UW',
        region: 'Waterloo',
        capacity: 10,
        tag_ids: []
      });

    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'Only organizers can submit events' });

    expect(queryMock.mock.calls.length).toBe(1);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/my-events/:email returns organizer approved and pending events', async () => {
    const approvedRows = [
      {
        id: 2,
        status: 'approved',
        title: 'Approved Event',
        event_date: '2026-04-20',
        event_time: '18:00:00'
      }
    ];

    const pendingRows = [
      {
        id: 1,
        status: 'pending',
        title: 'Pending Event',
        event_date: '2026-04-18',
        event_time: '17:00:00'
      }
    ];

    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5, role: 'organizer' }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, approvedRows))
      .mockImplementationOnce((sql, values, cb) => cb(null, pendingRows));

    const res = await request(app).get('/api/my-events/organizer@uwaterloo.ca');

    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body[0].title).toBe('Pending Event');
    expect(res.body[1].title).toBe('Approved Event');

    expect(queryMock.mock.calls.length).toBe(3);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/my-events/:email returns 404 when user is not found', async () => {
    queryMock.mockImplementationOnce((sql, values, cb) => cb(null, []));

    const res = await request(app).get('/api/my-events/missing@uwaterloo.ca');

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ error: 'User not found' });

    expect(queryMock.mock.calls.length).toBe(1);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('GET /api/my-events/:email returns 403 when user is not an organizer', async () => {
    queryMock.mockImplementationOnce((sql, values, cb) =>
      cb(null, [{ user_id: 5, role: 'student' }])
    );

    const res = await request(app).get('/api/my-events/student@uwaterloo.ca');

    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'Only organizers can view this page' });

    expect(queryMock.mock.calls.length).toBe(1);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('DELETE /api/my-events/pending/:pendingEventId deletes pending event successfully', async () => {
    queryMock.mockImplementationOnce((sql, values, cb) =>
      cb(null, { affectedRows: 1 })
    );

    const res = await request(app)
      .delete('/api/my-events/pending/12')
      .send({ email: 'organizer@uwaterloo.ca' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Pending event deleted' });

    expect(queryMock.mock.calls.length).toBe(1);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('DELETE /api/my-events/pending/:pendingEventId returns 400 when email is missing', async () => {
    const res = await request(app)
      .delete('/api/my-events/pending/12')
      .send({});

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Email is required' });

    expect(queryMock.mock.calls.length).toBe(0);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('PUT /api/my-events/pending/:pendingEventId updates pending event successfully', async () => {
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 2 }));

    const res = await request(app)
      .put('/api/my-events/pending/14')
      .send({
        email: 'organizer@uwaterloo.ca',
        title: 'Updated Pending Event',
        description: 'Updated desc',
        event_date: '2026-04-25',
        event_time: '15:00:00',
        end_date: null,
        end_time: null,
        location: 'SCH',
        university: 'UW',
        region: 'Waterloo',
        capacity: 60,
        tag_ids: [1, 2]
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Pending event updated successfully' });

    expect(queryMock.mock.calls.length).toBe(3);
    expect(endMock.mock.calls.length).toBe(1);
  });

  test('PUT /api/my-events/pending/:pendingEventId returns 400 when required fields are missing', async () => {
    const res = await request(app)
      .put('/api/my-events/pending/14')
      .send({
        email: 'organizer@uwaterloo.ca',
        title: '',
        description: '',
        event_date: '',
        event_time: '',
        location: '',
        university: '',
        region: ''
      });

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Missing required fields' });

    expect(queryMock.mock.calls.length).toBe(0);
    expect(endMock.mock.calls.length).toBe(1);
  });
});