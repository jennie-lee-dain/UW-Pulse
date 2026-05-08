import request from 'supertest';
import mysql from 'mysql';
import { jest } from '@jest/globals';

let app;

// test suite for report-related API routes
describe('Report routes', () => {

  let queryMock;
  let endMock;

  // setup mocks before each test
  beforeEach(async () => {

    // create mock functions for database query and connection end
    queryMock = jest.fn();
    endMock = jest.fn();

    // mock the mysql connection to use our mock functions
    mysql.createConnection = jest.fn(() => ({
      query: queryMock,
      end: endMock,
    }));

    // import the app from server.js to test its routes
    const mod = await import('../server.js');
    app = mod.app;
  });

  // reset all mocks after each test to avoid interference between tests
  afterEach(() => {
    jest.clearAllMocks();
  });

  // test 1: POST /api/reports successfully reports an event when user exists
  test('POST /api/reports reports an event successfully (happy path)', async () => {

    // mock the queries: first finds user, then checks for existing report, then inserts new report
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, []))
      .mockImplementationOnce((sql, values, cb) => cb(null, { insertId: 42 }));

    // make a POST request to report an event
    const res = await request(app)
      .post('/api/reports')
      .send({
        email: 'student@uwaterloo.ca',
        event_id: 10,
        report_description: 'Event contains inappropriate content'
      });

    // assert the response is successful
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Event reported' });

    // verify all three queries were executed and connection was closed
    expect(queryMock).toHaveBeenCalledTimes(3);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 2: POST /api/reports rejects request when user already reported the event
  test('POST /api/reports returns message when event already reported', async () => {

    // mock queries: finds user, then finds existing report (no insert needed)
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ activity_id: 15 }]));

    // make a POST request to report an event that's already reported
    const res = await request(app)
      .post('/api/reports')
      .send({
        email: 'student@uwaterloo.ca',
        event_id: 10,
        report_description: 'Event contains inappropriate content'
      });

    // assert the response indicates the event is already reported
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Event already reported' });

    // verify only two queries were made (no insert)
    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 3: POST /api/reports rejects request when missing required fields
  test('POST /api/reports returns 400 when email or event_id is missing', async () => {

    // make a POST request without an event_id
    const res = await request(app)
      .post('/api/reports')
      .send({
        email: 'student@uwaterloo.ca',
        report_description: 'Event contains inappropriate content'
      });

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Missing email or event_id' });

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 4: POST /api/reports rejects request when description is empty
  test('POST /api/reports returns 400 when report description is missing', async () => {

    // make a POST request without a report description
    const res = await request(app)
      .post('/api/reports')
      .send({
        email: 'student@uwaterloo.ca',
        event_id: 10,
        report_description: '   '
      });

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Report description is required' });

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 5: DELETE /api/reports removes the user's report for an event
  test('DELETE /api/reports removes a user\'s report successfully', async () => {

    // mock queries: finds user, then deletes the report
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }));

    // make a DELETE request to unreport an event
    const res = await request(app)
      .delete('/api/reports')
      .send({
        email: 'student@uwaterloo.ca',
        event_id: 10
      });

    // assert the response is successful
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Event unreported' });

    // verify both queries were executed and connection was closed
    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 6: DELETE /api/reports returns success message when report doesn't exist
  test('DELETE /api/reports returns message when event was not reported', async () => {

    // mock queries: finds user, then finds no report to delete
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 0 }));

    // make a DELETE request to unreport an event that wasn't reported
    const res = await request(app)
      .delete('/api/reports')
      .send({
        email: 'student@uwaterloo.ca',
        event_id: 10
      });

    // assert the response is still successful with appropriate message
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ message: 'Event was not reported' });

    // verify both queries were executed
    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 7: DELETE /api/reports returns 400 when missing required fields
  test('DELETE /api/reports returns 400 when email or event_id is missing', async () => {

    // make a DELETE request without an event_id
    const res = await request(app)
      .delete('/api/reports')
      .send({
        email: 'student@uwaterloo.ca'
      });

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Missing email or event_id' });

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 8: GET /api/reports retrieves all unresolved reports for admin panel
  test('GET /api/reports retrieves unresolved reports successfully', async () => {

    // mock the query to return unresolved report data
    const fakeReports = [
      {
        event_id: 10,
        title: 'Problematic Event',
        description: 'Event description',
        event_date: '2026-04-01',
        event_time: '18:00:00',
        end_date: '2026-04-01',
        end_time: '20:00:00',
        location: 'RCH 101',
        university: 'UW',
        region: 'Waterloo',
        organizer_id: 3,
        organizer_name: 'John Organizer',
        report_count: 5,
        reporter_emails: 'user1@uwaterloo.ca, user2@uwaterloo.ca'
      }
    ];

    queryMock.mockImplementation((sql, callbackOrValues, callback) => {
      // Handle both query(sql, callback) and query(sql, values, callback) patterns
      const actualCallback = typeof callbackOrValues === 'function' ? callbackOrValues : callback;
      actualCallback(null, fakeReports);
    });

    // make a GET request to retrieve all unresolved reports
    const res = await request(app).get('/api/reports');

    // assert the response is successful and contains the report data
    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].event_id).toBe(10);
    expect(res.body[0].report_count).toBe(5);

    // verify the query was called and connection was closed
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 9: GET /api/reports returns empty array when no reports exist
  test('GET /api/reports returns empty array when no unresolved reports', async () => {

    // mock the query to return no results
    queryMock.mockImplementation((sql, callbackOrValues, callback) => {
      // Handle both query(sql, callback) and query(sql, values, callback) patterns
      const actualCallback = typeof callbackOrValues === 'function' ? callbackOrValues : callback;
      actualCallback(null, []);
    });

    // make a GET request when there are no unresolved reports
    const res = await request(app).get('/api/reports');

    // assert the response is successful with empty array
    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(0);

    // verify the query was called
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });
});