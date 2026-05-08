import request from 'supertest';
import mysql from 'mysql';
import { jest } from '@jest/globals';

let app;

// test suite for admin moderation operations: organizer verification and event approval
describe('Admin operations', () => {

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

  // test 1: POST /api/organizer-verification-request successfully creates request
  test('POST /api/organizer-verification-request creates verification request', async () => {

    // mock queries: finds user, checks existing requests, inserts new verification request
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 7, role: 'student' }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, []))
      .mockImplementationOnce((sql, values, cb) => cb(null, { insertId: 99 }));

    // make a POST request to request organizer verification
    const res = await request(app)
      .post('/api/organizer-verification-request')
      .send({
        email: 'neworganizer@uwaterloo.ca'
      });

    // assert the response is successful
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toEqual('Verification request submitted successfully');
    expect(res.body.verification_id).toBe(99);
    expect(res.body.status).toEqual('pending');

    // verify all three queries were executed
    expect(queryMock).toHaveBeenCalledTimes(3);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 2: POST /api/organizer-verification-request rejects if user is already organizer
  test('POST /api/organizer-verification-request rejects if already organizer', async () => {

    // mock query to find user with organizer role
    queryMock.mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 5, role: 'organizer' }]));

    // make a POST request with an organizer account
    const res = await request(app)
      .post('/api/organizer-verification-request')
      .send({
        email: 'existing@uwaterloo.ca'
      });

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual('Your account is already an organizer account');

    // verify only one query was made (no further checks)
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 3: POST /api/organizer-verification-request rejects if already has pending request
  test('POST /api/organizer-verification-request rejects if pending request exists', async () => {

    // mock queries: finds user, then finds existing pending request
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 7, role: 'student' }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ verification_id: 50, status: 'pending' }]));

    // make a POST request when user already has a pending request
    const res = await request(app)
      .post('/api/organizer-verification-request')
      .send({
        email: 'student@uwaterloo.ca'
      });

    // assert the response returns a 400 error with appropriate message
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual('You have already requested organizer verification. Please wait for admin review.');

    // verify two queries were made
    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 4: POST /api/organizer-verification-request rejects if email is missing
  test('POST /api/organizer-verification-request returns 400 when email is missing', async () => {

    // make a POST request without an email
    const res = await request(app)
      .post('/api/organizer-verification-request')
      .send({});

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual('Email is required');

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 5: GET /api/organizer-verification-request retrieves user's verification status
  test('GET /api/organizer-verification-request retrieves verification status', async () => {

    // mock query to return user and verification details
    queryMock.mockImplementation((sql, callbackOrValues, callback) => {
      const actualCallback = typeof callbackOrValues === 'function' ? callbackOrValues : callback;
      actualCallback(null, [{
        user_id: 7,
        role: 'student',
        verification_id: 50,
        status: 'pending',
        requested_at: '2026-03-20 10:00:00',
        rejection_reason: null
      }]);
    });

    // make a GET request to retrieve verification status
    const res = await request(app)
      .get('/api/organizer-verification-request?email=student@uwaterloo.ca');

    // assert the response contains the verification details
    expect(res.statusCode).toBe(200);
    expect(res.body.user_id).toBe(7);
    expect(res.body.verification_id).toBe(50);
    expect(res.body.status).toEqual('pending');

    // verify the query was called
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 6: GET /api/organizer-verification-request returns null status for non-existent request
  test('GET /api/organizer-verification-request returns null for user without request', async () => {

    // mock query to return user with no verification record
    queryMock.mockImplementation((sql, callbackOrValues, callback) => {
      const actualCallback = typeof callbackOrValues === 'function' ? callbackOrValues : callback;
      actualCallback(null, [{
        user_id: 9,
        role: 'student',
        verification_id: null,
        status: null,
        requested_at: null,
        rejection_reason: null
      }]);
    });

    // make a GET request for a user without verification request
    const res = await request(app)
      .get('/api/organizer-verification-request?email=novice@uwaterloo.ca');

    // assert the response shows no pending request
    expect(res.statusCode).toBe(200);
    expect(res.body.verification_id).toBeNull();
    expect(res.body.status).toBeNull();

    // verify the query was called
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 7: GET /api/pending-verifications retrieves all pending requests for admin
  test('GET /api/pending-verifications returns all pending verification requests', async () => {

    // mock query to return pending verification requests
    const pendingRequests = [
      {
        verification_id: 50,
        user_id: 7,
        name: 'Alice Johnson',
        email: 'alice@uwaterloo.ca',
        status: 'pending',
        requested_at: '2026-03-20 10:00:00',
        reviewed_at: null,
        rejection_reason: null
      },
      {
        verification_id: 51,
        user_id: 8,
        name: 'Bob Smith',
        email: 'bob@uwaterloo.ca',
        status: 'pending',
        requested_at: '2026-03-21 14:30:00',
        reviewed_at: null,
        rejection_reason: null
      }
    ];

    queryMock.mockImplementation((sql, callbackOrValues, callback) => {
      const actualCallback = typeof callbackOrValues === 'function' ? callbackOrValues : callback;
      actualCallback(null, pendingRequests);
    });

    // make a GET request to retrieve all pending verifications
    const res = await request(app).get('/api/pending-verifications');

    // assert the response contains all pending requests
    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(2);
    expect(res.body[0].name).toEqual('Alice Johnson');
    expect(res.body[1].status).toEqual('pending');

    // verify the query was called
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 8: GET /api/pending-verifications returns empty when no pending requests
  test('GET /api/pending-verifications returns empty array when no requests', async () => {

    // mock query to return no results
    queryMock.mockImplementation((sql, callbackOrValues, callback) => {
      const actualCallback = typeof callbackOrValues === 'function' ? callbackOrValues : callback;
      actualCallback(null, []);
    });

    // make a GET request when there are no pending requests
    const res = await request(app).get('/api/pending-verifications');

    // assert the response is an empty array
    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(0);

    // verify the query was called
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 9: PUT /api/organizer-verification-request/:id approves verification and upgrades role
  test('PUT /api/organizer-verification-request/:id approves verification request', async () => {

    // mock queries: gets verification request, updates verification status, updates user role
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 7 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }));

    // make a PUT request to approve the verification
    const res = await request(app)
      .put('/api/organizer-verification-request/50')
      .send({
        status: 'approved'
      });

    // assert the response confirms approval
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toEqual('Verification request approved. User role upgraded to organizer.');
    expect(res.body.status).toEqual('approved');

    // verify all three queries were executed
    expect(queryMock).toHaveBeenCalledTimes(3);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 10: PUT /api/organizer-verification-request/:id rejects verification with reason
  test('PUT /api/organizer-verification-request/:id rejects verification request', async () => {

    // mock queries: gets verification request, updates verification status (no role update for rejection)
    queryMock
      .mockImplementationOnce((sql, values, cb) => cb(null, [{ user_id: 8 }]))
      .mockImplementationOnce((sql, values, cb) => cb(null, { affectedRows: 1 }));

    // make a PUT request to reject the verification with a reason
    const res = await request(app)
      .put('/api/organizer-verification-request/51')
      .send({
        status: 'rejected',
        rejection_reason: 'Insufficient organization details provided'
      });

    // assert the response confirms rejection
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toEqual('Verification request rejected.');
    expect(res.body.status).toEqual('rejected');

    // verify both queries were executed (no role update for rejection)
    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 11: PUT /api/organizer-verification-request/:id rejects invalid status
  test('PUT /api/organizer-verification-request/:id rejects invalid status', async () => {

    // make a PUT request with invalid status
    const res = await request(app)
      .put('/api/organizer-verification-request/50')
      .send({
        status: 'invalid_status'
      });

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual("Status must be 'approved' or 'rejected'");

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 12: PUT /api/organizer-verification-request/:id returns 400 when status is missing
  test('PUT /api/organizer-verification-request/:id returns 400 when status is missing', async () => {

    // make a PUT request without a status
    const res = await request(app)
      .put('/api/organizer-verification-request/50')
      .send({});

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual('Verification ID and status are required');

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 13: PUT /api/organizer-verification-request/:id returns 404 when request not found
  test('PUT /api/organizer-verification-request/:id returns 404 when verification not found', async () => {

    // mock query to find no verification request
    queryMock.mockImplementationOnce((sql, values, cb) => cb(null, []));

    // make a PUT request for non-existent verification
    const res = await request(app)
      .put('/api/organizer-verification-request/9999')
      .send({
        status: 'approved'
      });

    // assert the response returns a 404 error
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toEqual('Verification request not found');

    // verify only one query was made
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 14: POST /api/reports/:eventId/approve marks reported event as approved
  test('POST /api/reports/:eventId/approve marks event as approved', async () => {

    // mock the query to update activity rows
    queryMock.mockImplementation((sql, values, cb) => cb(null, { affectedRows: 3 }));

    // make a POST request to approve a reported event
    const res = await request(app).post('/api/reports/15/approve');

    // assert the response confirms approval
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toEqual('Report approved');
    expect(res.body.approved_reports).toBe(3);

    // verify the query was called and connection was closed
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  // test 15: POST /api/reports/:eventId/approve rejects invalid event id
  test('POST /api/reports/:eventId/approve rejects invalid event id', async () => {

    // make a POST request with non-numeric event id
    const res = await request(app).post('/api/reports/not-a-number/approve');

    // assert the response returns a 400 error
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual("Invalid event_id");

    // verify no database queries were made
    expect(queryMock).toHaveBeenCalledTimes(0);
    expect(endMock).toHaveBeenCalledTimes(1);
  });
});