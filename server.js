import mysql from 'mysql';
import config from './config.js';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import bodyParser from 'body-parser';

const serverFile = fileURLToPath(import.meta.url);
const serverDir = path.dirname(serverFile);

const app = express();
const port = process.env.PORT || 5000;

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(serverDir, "client/build")));

// GET /api/events -Retrieves all events along with organizer information
app.get('/api/events', (req, res) => {
  const connection = mysql.createConnection(config);

  const sql = `
    SELECT 
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      e.capacity,
      u.user_id AS organizer_id,
      u.name AS organizer_name,
      COUNT(DISTINCT CASE WHEN a.action = 'saved' THEN a.activity_id END) AS bookmark_count,
      COUNT(DISTINCT CASE WHEN ar.action = 'registered' THEN ar.activity_id END) AS registered_count,
      GROUP_CONCAT(DISTINCT t.tag_name) AS tags,
      GROUP_CONCAT(DISTINCT t.tag_id) AS tag_ids
    FROM events e
    JOIN users u ON e.organizer_id = u.user_id
    LEFT JOIN activity a 
      ON e.event_id = a.event_id
    LEFT JOIN activity ar
      ON e.event_id = ar.event_id
    LEFT JOIN event_tags et
      ON e.event_id = et.event_id
    LEFT JOIN tags t
      ON et.tag_id = t.tag_id
    GROUP BY
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      e.capacity,
      u.user_id,
      u.name
    ORDER BY e.event_date ASC
  `;

  connection.query(sql, (error, results) => {
    if (error) {
      console.error('Events query error:', error.message);
      connection.end();
      return res.status(500).json({ error: 'Failed to retrieve events' });
    }
    
    const formattedResults = results.map((event) => ({
      ...event,
      capacity: event.capacity,
      registered_count: Number(event.registered_count) || 0,
      is_full:
        event.capacity !== null &&
        event.capacity !== undefined &&
        Number(event.registered_count) >= Number(event.capacity)
    }));

    res.json(formattedResults);

    connection.end();
  });
});

// GET /api/events/university
app.post('/api/events/university', (req, res) => {
  const connection = mysql.createConnection(config);
  const universityList = req.body.universities;

  if (!universityList || universityList.length === 0) {
    connection.end();
    return res.json([]);
  }

  const query = `
    SELECT DISTINCT
      event_id,
      title,
      description,
      event_date,
      event_time,
      end_date,
      end_time,
      location,
      university
    FROM events
    WHERE university IN (?)
    ORDER BY event_date ASC
  `;

  connection.query(query, [universityList], (err, results) => {
    if (err) {
      console.error(err);
      connection.end();
      return res.status(500).json({ error: "Server error" });
    }

    res.json(results);
    connection.end();
  });
});


// GET /api/event/:id
app.get('/api/event/:id', (req, res) => {
  const connection = mysql.createConnection(config);
  const eventId = req.params.id;

  const query = `
    SELECT 
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      u.user_id AS organizer_id,
      u.name AS organizer_name,
      GROUP_CONCAT(t.tag_name) AS tags
    FROM events e
    LEFT JOIN users u ON e.organizer_id = u.user_id
    LEFT JOIN event_tags et ON e.event_id = et.event_id
    LEFT JOIN tags t ON et.tag_id = t.tag_id
    WHERE e.event_id = ?
    GROUP BY e.event_id
  `;

  connection.query(query, [eventId], (err, results) => {
    if (err) {
      console.error(err);
      connection.end();
      return res.status(500).json({ error: "Server error" });
    }

    if (results.length === 0) {
      connection.end();
      return res.status(404).json({ error: "Event not found" });
    }

    const event = results[0];
    const tags = event.tags ? event.tags.split(",") : [];

    res.json({
      event_id: event.event_id,
      title: event.title,
      description: event.description,
      event_date: event.event_date,
      event_time: event.event_time,
      end_date: event.end_date,
      end_time: event.end_time,
      location: event.location,
      university: event.university || null,
      organizer_id: event.organizer_id || null,
      organizer: event.organizer_name || null,
      tags: tags
    });

    connection.end();
  });
});


app.get("/api/events/region", (req, res) => {
  const connection = mysql.createConnection(config);
  const region = req.query.region;

  let sql = `
    SELECT
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.university,
      e.region,
      e.location,
      u.user_id AS organizer_id,
      u.name AS organizer_name,
      COUNT(a.activity_id) AS bookmark_count
    FROM events e
    JOIN users u ON e.organizer_id = u.user_id
    LEFT JOIN activity a
      ON e.event_id = a.event_id AND a.action = 'saved'
  `;

  let values = [];

  if (region && region !== "All") {
    sql += ` WHERE e.region = ? `;
    values.push(region);
  }

  sql += `
    GROUP BY
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.university,
      e.region,
      e.location,
      u.user_id,
      u.name
    ORDER BY e.event_date ASC
  `;

  connection.query(sql, values, (error, results) => {
    if (error) {
      console.error("Database error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Could not get events" });
    }

    res.json(results);
    connection.end();
  });
});

// POST /api/events/search
app.post('/api/events/search', (req, res) => {
  const connection = mysql.createConnection(config);

  const keyword = req.body.keyword;
  const universities = req.body.universities;
  const region = req.body.region;

  let sql = `
    SELECT
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      u.user_id AS organizer_id,
      u.name AS organizer_name,
      e.capacity,
      COUNT(DISTINCT CASE WHEN a.action = 'saved' THEN a.activity_id END) AS bookmark_count,
      COUNT(DISTINCT CASE WHEN ar.action = 'registered' THEN ar.activity_id END) AS registered_count,
      GROUP_CONCAT(DISTINCT t.tag_name) AS tags,
      GROUP_CONCAT(DISTINCT t.tag_id) AS tag_ids
    FROM events e
    JOIN users u ON e.organizer_id = u.user_id
    LEFT JOIN activity a ON e.event_id = a.event_id
    LEFT JOIN activity ar ON e.event_id = ar.event_id
    LEFT JOIN event_tags et ON e.event_id = et.event_id
    LEFT JOIN tags t ON et.tag_id = t.tag_id
    WHERE 1=1
  `;

  let values = [];

  if (keyword && keyword.trim() !== "") {
    sql += `
      AND (
        LOWER(e.title) LIKE LOWER(?)
        OR LOWER(e.description) LIKE LOWER(?)
      )
    `;
    const searchTerm = "%" + keyword + "%";
    values.push(searchTerm, searchTerm);
  }

  if (universities && universities.length > 0) {
    sql += ` AND e.university IN (?) `;
    values.push(universities);
  }

  if (region && region !== "All") {
    sql += ` AND e.region = ? `;
    values.push(region);
  }

  sql += `
    GROUP BY
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      u.user_id,
      u.name,
      e.capacity
    ORDER BY e.event_date ASC
  `;

  connection.query(sql, values, (error, results) => {
    if (error) {
      console.error("Search error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Server error" });
    }

    const formattedResults = results.map((event) => ({
      ...event,
      capacity: event.capacity,
      registered_count: Number(event.registered_count) || 0,
      is_full:
        event.capacity !== null &&
        event.capacity !== undefined &&
        Number(event.registered_count) >= Number(event.capacity)
    }));

    res.json(formattedResults);

    connection.end();
  });
});


// POST /api/users/register - saves a new user's name and email to the database after signup
app.post('/api/users/register', (req, res) => {

  const connection = mysql.createConnection(config);

  const { name, email, role } = req.body;
  const userRole = role && (role === "organizer" || role === "admin") ? role : "student";

  // basic validation to make sure name and email are provided
  if (!name || !email) {
    connection.end();
    return res.status(400).json({ error: "Name and email are required" });
  }

  const sql = `
    INSERT INTO users (name, email, password_hash, role)
    VALUES (?, ?, 'firebase_user', ?)
  `;

  connection.query(sql, [name, email, userRole], (err, results) => {
    if (err) {
      console.error("Register error:", err.message);
      connection.end();
      return res.status(500).json({ error: "Failed to register user" });
    }

    res.json({ message: "User registered successfully", user_id: results.insertId });
    connection.end();
  });
});

// GET /api/users/exists - checks whether a user row exists for an email
// used by SignupLoginPage to clarify error messages when a user tries to sign in
// but their account has been deleted from the database.
// returns { exists: boolean }
app.get('/api/users/exists', (req, res) => {
  const connection = mysql.createConnection(config);
  const email = String(req.query.email || "").trim();

  // validate required parameter
  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  // query for any user with the given email
  const sql = `SELECT user_id FROM users WHERE email = ? LIMIT 1`;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("User exists lookup error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to check user" });
    }

    // return true if user found, false otherwise
    connection.end();
    return res.json({ exists: results.length > 0 });
  });
});

// get /api/user-details - fetch user details by email
app.get('/api/user-details', (req, res) => {
  const connection = mysql.createConnection(config);
  const email = String(req.query.email || "").trim();

  // validate required parameter
  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  // query for user details
  const sql = `SELECT user_id, name, email, role FROM users WHERE email = ? LIMIT 1`;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("User details lookup error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch user details" });
    }

    if (results.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    connection.end();
    return res.json(results[0]);
  });
});

// DELETE /api/users - deletes a user's account and associated data
// removes all user records from the database in a transaction to ensure data consistency.
// the deletion order ensures referential integrity:
// 1. activity (depends on user_id)
// 2. followed_organizers (as student and as organizer)
// 3. folder_events (through folder cascade)
// 4. bookmark_folders (depends on user_id)
// 5. users (the main user record)
// uses database transactions to rollback all changes if any step fails.
app.delete('/api/users', (req, res) => {
  const connection = mysql.createConnection(config);
  const email = String(req.body?.email || "").trim();

  // validate required email parameter
  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  // first, find the user by email to get their user_id
  const findUserSql = `SELECT user_id FROM users WHERE email = ? LIMIT 1`;

  connection.query(findUserSql, [email], (findError, findResults) => {
    if (findError) {
      console.error("Find user for delete error:", findError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    // handle case where user doesn't exist
    if (findResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "Account not found" });
    }

    const userId = findResults[0].user_id;

    // prepare all deletion queries in order of dependency
    // delete user's activity records (bookmarks, registrations, reports)
    const deleteActivitySql = `DELETE FROM activity WHERE user_id = ?`;
    // delete relationships where user is a follower
    const deleteFollowedAsStudentSql = `DELETE FROM followed_organizers WHERE user_id = ?`;
    // delete relationships where user is an organizer being followed
    const deleteFollowedAsOrganizerSql = `DELETE FROM followed_organizers WHERE organizer_id = ?`;
    // delete all events in folders owned by the user
    const deleteFolderEventsSql = `
      DELETE fe
      FROM folder_events fe
      JOIN bookmark_folders bf ON fe.folder_id = bf.folder_id
      WHERE bf.user_id = ?`;
    // delete all bookmark folders owned by the user
    const deleteFoldersSql = `DELETE FROM bookmark_folders WHERE user_id = ?`;
    // finally, delete the user record itself
    const deleteUserSql = `DELETE FROM users WHERE user_id = ?`;

    // helper function to handle transaction rollback on error
    const rollbackAndRespond = (logMessage, errorMessage) => {
      console.error(logMessage);
      return connection.rollback(() => {
        connection.end();
        return res.status(500).json({ error: errorMessage });
      });
    };

    // start a transaction to ensure all-or-nothing deletion
    connection.beginTransaction((txError) => {
      if (txError) {
        console.error("Begin account delete transaction error:", txError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to delete account" });
      }

      // step 1: Delete activity records
      connection.query(deleteActivitySql, [userId], (activityError) => {
        if (activityError) {
          return rollbackAndRespond(`Delete user activity error: ${activityError.message}`, "Failed to delete account");
        }

        // step 2: Delete followed organizers where this user is the follower
        connection.query(deleteFollowedAsStudentSql, [userId], (followedStudentError) => {
          if (followedStudentError) {
            return rollbackAndRespond(`Delete followed organizers (student side) error: ${followedStudentError.message}`, "Failed to delete account");
          }

          // step 3: Delete followed organizers where this user is the organizer
          connection.query(deleteFollowedAsOrganizerSql, [userId], (followedOrganizerError) => {
            if (followedOrganizerError) {
              return rollbackAndRespond(`Delete followed organizers (organizer side) error: ${followedOrganizerError.message}`, "Failed to delete account");
            }

            // step 4: Delete events that are in user's bookmark folders
            connection.query(deleteFolderEventsSql, [userId], (folderEventsError) => {
              if (folderEventsError) {
                return rollbackAndRespond(`Delete folder events error: ${folderEventsError.message}`, "Failed to delete account");
              }

              // step 5: Delete user's bookmark folders
              connection.query(deleteFoldersSql, [userId], (foldersError) => {
                if (foldersError) {
                  return rollbackAndRespond(`Delete bookmark folders error: ${foldersError.message}`, "Failed to delete account");
                }

                // step 6: Delete the user record itself
                connection.query(deleteUserSql, [userId], (deleteUserError, deleteUserResults) => {
                  if (deleteUserError) {
                    return rollbackAndRespond(`Delete user row error: ${deleteUserError.message}`, "Failed to delete account");
                  }

                  // verify that a row was actually deleted
                  if ((deleteUserResults.affectedRows || 0) === 0) {
                    return rollbackAndRespond("Delete user row affected 0 rows", "Failed to delete account");
                  }

                  // all deletions successful, commit the transaction
                  connection.commit((commitError) => {
                    if (commitError) {
                      return rollbackAndRespond(`Commit account delete error: ${commitError.message}`, "Failed to delete account");
                    }

                    connection.end();
                    return res.json({ message: "Account and associated data deleted" });
                  });
                });
              });
            });
          });
        });
      });
    });
  });
});


// POST /api/organizer-verification-request - student requests organizer verification
// creates a new pending verification request if user is a student
app.post('/api/organizer-verification-request', (req, res) => {
  const connection = mysql.createConnection(config);
  const email = String(req.body?.email || "").trim();

  // validate email parameter
  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  // first, find the user by email to get their user_id and role
  const findUserSql = `SELECT user_id, role FROM users WHERE email = ? LIMIT 1`;

  connection.query(findUserSql, [email], (findError, findResults) => {
    if (findError) {
      console.error("Find user for verification error:", findError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (findResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = findResults[0].user_id;
    const role = findResults[0].role;

    // check if user is already an organizer
    if (role === "organizer" || role === "admin") {
      connection.end();
      return res.status(400).json({ error: "Your account is already an organizer account" });
    }

    // check if they already have a pending or approved request
    const checkExistingSql = `
      SELECT verification_id, status FROM organizer_verifications 
      WHERE user_id = ? AND status IN ('pending', 'approved')`;

    connection.query(checkExistingSql, [userId], (checkError, checkResults) => {
      if (checkError) {
        console.error("Check existing verification error:", checkError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to check verification status" });
      }

      if (checkResults.length > 0) {
        const existing = checkResults[0];
        if (existing.status === "approved") {
          connection.end();
          return res.status(400).json({ error: "Your account is already verified as an organizer" });
        } else {
          connection.end();
          return res.status(400).json({ error: "You have already requested organizer verification. Please wait for admin review." });
        }
      }

      // create a new verification request
      const insertSql = `
        INSERT INTO organizer_verifications (user_id, status)
        VALUES (?, 'pending')`;

      connection.query(insertSql, [userId], (insertError, insertResults) => {
        if (insertError) {
          console.error("Create verification request error:", insertError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to submit verification request" });
        }

        connection.end();
        return res.json({
          message: "Verification request submitted successfully",
          verification_id: insertResults.insertId,
          status: "pending"
        });
      });
    });
  });
});

// GET /api/organizer-verification-request - get user's verification status
// returns the user's current verification request status
app.get('/api/organizer-verification-request', (req, res) => {
  const connection = mysql.createConnection(config);
  const email = String(req.query.email || "").trim();

  // validate email parameter
  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  // find the user and their verification status
  const sql = `
    SELECT u.user_id, u.role, ov.verification_id, ov.status, ov.requested_at, ov.rejection_reason
    FROM users u
    LEFT JOIN organizer_verifications ov ON u.user_id = ov.user_id
    WHERE u.email = ? LIMIT 1`;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("Get verification status error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch verification status" });
    }

    if (results.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const user = results[0];
    connection.end();

    // return the verification status along with role
    return res.json({
      user_id: user.user_id,
      role: user.role,
      verification_id: user.verification_id || null,
      status: user.status || null,
      requested_at: user.requested_at || null,
      rejection_reason: user.rejection_reason || null
    });
  });
});

// GET /api/pending-verifications - get all pending verification requests (admin only)
// returns a list of pending verification requests with user details
app.get('/api/pending-verifications', (req, res) => {
  const connection = mysql.createConnection(config);

  const sql = `
    SELECT 
      ov.verification_id,
      ov.user_id,
      u.name,
      u.email,
      ov.status,
      ov.requested_at,
      ov.reviewed_at,
      ov.rejection_reason
    FROM organizer_verifications ov
    JOIN users u ON ov.user_id = u.user_id
    WHERE ov.status = 'pending'
    ORDER BY ov.requested_at ASC`;

  connection.query(sql, (error, results) => {
    if (error) {
      console.error("Get pending verifications error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch pending verifications" });
    }

    connection.end();
    return res.json(results || []);
  });
});

// PUT /api/organizer-verification-request/:id - admin approves or rejects a verification request
// updates the verification status and optionally sets a rejection reason
app.put('/api/organizer-verification-request/:id', (req, res) => {
  const connection = mysql.createConnection(config);
  const verificationId = req.params.id;
  const { status, rejection_reason } = req.body;

  // validate parameters
  if (!verificationId || !status) {
    connection.end();
    return res.status(400).json({ error: "Verification ID and status are required" });
  }

  if (!['approved', 'rejected'].includes(status)) {
    connection.end();
    return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
  }

  // first, get the verification request and user_id
  const getSql = `
    SELECT user_id FROM organizer_verifications 
    WHERE verification_id = ? LIMIT 1`;

  connection.query(getSql, [verificationId], (getError, getResults) => {
    if (getError) {
      console.error("Get verification error:", getError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find verification request" });
    }

    if (getResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "Verification request not found" });
    }

    const userId = getResults[0].user_id;

    // update the verification status
    const updateVerificationSql = `
      UPDATE organizer_verifications
      SET status = ?, reviewed_at = NOW(), rejection_reason = ?
      WHERE verification_id = ?`;

    connection.query(updateVerificationSql, [status, rejection_reason || null, verificationId], (updateError) => {
      if (updateError) {
        console.error("Update verification error:", updateError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to update verification status" });
      }

      // if approved, also update the user's role to "organizer"
      if (status === "approved") {
        const updateUserRoleSql = `
          UPDATE users SET role = 'organizer' WHERE user_id = ?`;

        connection.query(updateUserRoleSql, [userId], (roleError) => {
          if (roleError) {
            console.error("Update user role error:", roleError.message);
            connection.end();
            return res.status(500).json({ error: "Failed to upgrade user role" });
          }

          connection.end();
          return res.json({
            message: "Verification request approved. User role upgraded to organizer.",
            status: "approved"
          });
        });
      } else {
        // rejected
        connection.end();
        return res.json({
          message: "Verification request rejected.",
          status: "rejected"
        });
      }
    });
  });
});


// POST /api/reports - reports an event as inappropriate
// saves a report activity row for the given user and event, with a required description
app.post("/api/reports", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, event_id, report_description } = req.body;

  // "reported" is the schema-supported action value used to represent a report
  const reportAction = "reported";

  // trim the incoming description so whitespace-only input is treated as empty
  const reportDescription = typeof report_description === "string" ? report_description.trim() : "";

  // both email and event_id are required to link the report to a user and event
  if (!email || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or event_id" });
  }

  // a description is mandatory — empty reports are rejected before hitting the db
  if (!reportDescription) {
    connection.end();
    return res.status(400).json({ error: "Report description is required" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  // helper that checks existing report status and inserts a new report activity when needed
  const saveReport = (userId) => {

    // look for an existing non-approved report from this user for this event
    // this prevents the same user from submitting duplicate reports
    const checkSql = `
      SELECT activity_id
      FROM activity
      WHERE user_id = ? AND event_id = ? AND action IN (?, ?)
        AND TRIM(COALESCE(description, '')) <> ''
        AND COALESCE(description, '') NOT LIKE '[APPROVED] %'`;

    connection.query(checkSql, [userId, event_id, "submitted", "reported"], (checkError, checkResults) => {
      if (checkError) {
        console.error("Check report error:", checkError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to check report status" });
      }

      // if a matching non-approved report row exists, tell the client and exit early
      if (checkResults.length > 0) {
        connection.end();
        return res.json({ message: "Event already reported" });
      }

      // insert a new activity row with the report description
      const insertSql = `
        INSERT INTO activity (user_id, event_id, action, description)
        VALUES (?, ?, ?, ?)`;

      connection.query(insertSql, [userId, event_id, reportAction, reportDescription], (insertError) => {
        if (insertError) {
          console.error("Insert report error:", insertError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to report event" });
        }

        res.json({ message: "Event reported" });
        connection.end();
      });
    });
  };

  // look up the user by email first before saving the report
  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    // if the user already exists in the db, save the report directly
    if (userResults.length > 0) {
      return saveReport(userResults[0].user_id);
    }

    // if the firebase user is missing in MySQL, create a minimal row so reporting can still proceed
    // this can happen if the user signed up but the /api/users/register call failed silently
    const derivedName = email.split("@")[0] || "Student";
    const createUserSql = `
      INSERT INTO users (name, email, password_hash)
      VALUES (?, ?, 'firebase_user')`;

    connection.query(createUserSql, [derivedName, email], (createError, createResult) => {
      if (createError) {
        console.error("Create user for report error:", createError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to create user for report" });
      }

      // save the report using the newly created user's id
      return saveReport(createResult.insertId);
    });
  });
});


// DELETE /api/reports - removes a user's own report for an event (unreport)
// only removes the report row for the requesting user, not all reports for the event
app.delete("/api/reports", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, event_id } = req.body;

  if (!email || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or event_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    // if the user doesn't exist they couldn't have reported, so treat as a no-op
    if (userResults.length === 0) {
      connection.end();
      return res.json({ message: "Event was not reported" });
    }

    const userId = userResults[0].user_id;

    // remove both "submitted" and "reported" action values for backwards compatibility
    // with older report rows that may have used a different action string
    const deleteSql = `
      DELETE FROM activity
      WHERE user_id = ? AND event_id = ? AND action IN (?, ?)`;

    connection.query(deleteSql, [userId, event_id, "submitted", "reported"], (deleteError, deleteResults) => {
      if (deleteError) {
        console.error("Unreport error:", deleteError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to unreport event" });
      }

      connection.end();

      // return a different message depending on whether any rows were actually deleted
      if (deleteResults.affectedRows > 0) {
        return res.json({ message: "Event unreported" });
      }
      return res.json({ message: "Event was not reported" });
    });
  });
});


// GET /api/reports - retrieves all unresolved reported events for the admin panel
// excludes events whose report rows have already been approved by an admin
app.get("/api/reports", (req, res) => {
  const connection = mysql.createConnection(config);

  // only include unresolved report rows:
  // - action must be "submitted" or "reported"
  // - description must be non-empty (to exclude soft-report rows with no reason)
  // - description must not start with "[APPROVED]" (admin-resolved reports are excluded)
  const sql = `
    SELECT
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      organizer.user_id AS organizer_id,
      organizer.name AS organizer_name,
      COUNT(DISTINCT a.activity_id) AS report_count,
      GROUP_CONCAT(DISTINCT reporter.email ORDER BY reporter.email SEPARATOR ', ') AS reporter_emails
    FROM activity a
    JOIN events e ON a.event_id = e.event_id
    JOIN users reporter ON a.user_id = reporter.user_id
    LEFT JOIN users organizer ON e.organizer_id = organizer.user_id
    WHERE a.action IN ('submitted', 'reported')
      AND TRIM(COALESCE(a.description, '')) <> ''
      AND COALESCE(a.description, '') NOT LIKE '[APPROVED] %'
    GROUP BY
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      organizer.user_id,
      organizer.name
    ORDER BY report_count DESC, e.event_date ASC`;

  // sort by report count descending so the most-reported events appear first
  connection.query(sql, (error, results) => {
    if (error) {
      console.error("Fetch reports error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to retrieve reports" });
    }

    res.json(results);
    connection.end();
  });
});


// POST /api/reports/:eventId/approve - marks a reported event as reviewed and approved by admin
// does NOT delete the event, it stays live on the platform
// prepends "[APPROVED]" to the description of matching report rows so they are excluded
// from the GET /api/reports query without losing the audit history
app.post("/api/reports/:eventId/approve", (req, res) => {
  const connection = mysql.createConnection(config);

  // normalize the route param to a number before any validation or querying
  const eventId = Number(req.params.eventId);

  // guard against non-numeric or zero/negative ids to avoid accidental broad updates
  if (!Number.isInteger(eventId) || eventId <= 0) {
    connection.end();
    return res.status(400).json({ error: "Invalid event_id" });
  }

  // prefix matching report rows with "[APPROVED]" so they are excluded from the admin view
  // this preserves the full report history while removing the item from the active view
  const approveSql = `
    UPDATE activity
    SET description = CONCAT('[APPROVED] ', description)
    WHERE event_id = ?
      AND action IN ('submitted', 'reported')
      AND TRIM(COALESCE(description, '')) <> ''
      AND COALESCE(description, '') NOT LIKE '[APPROVED] %'
  `;

  connection.query(approveSql, [eventId], (error, results) => {
    if (error) {
      console.error("Approve report error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to approve report" });
    }

    connection.end();

    // return how many rows were updated which is useful for debugging
    return res.json({
      message: "Report approved",
      approved_reports: results.affectedRows || 0
    });
  });
});


// DELETE /api/events/:eventId - permanently deletes an event and all related rows
// admin-only action which is triggered from the reported events panel after explicit confirmation
app.delete('/api/events/:eventId', (req, res) => {
  const connection = mysql.createConnection(config);

  // parse the route param once so all checks and queries use the same typed value
  const eventId = Number(req.params.eventId);

  // reject invalid ids early before any database mutations are attempted
  if (!Number.isInteger(eventId) || eventId <= 0) {
    connection.end();
    return res.status(400).json({ error: 'Invalid event_id' });
  }

  // confirm the event exists first so we return a clear 404
  const findEventSql = `SELECT event_id FROM events WHERE event_id = ? LIMIT 1`;

  connection.query(findEventSql, [eventId], (findError, findResults) => {
    if (findError) {
      console.error("Find event error:", findError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find event" });
    }

    if (findResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "Event not found" });
    }

    // delete related rows in dependency-safe order to avoid foreign key constraint errors

    // 1. remove all user activity tied to this event (reports, bookmarks, etc.)
    const deleteActivitySql = `DELETE FROM activity WHERE event_id = ?`;

    // 2. remove junction-table rows linking this event to any bookmark folders
    const deleteFolderLinksSql = `DELETE FROM folder_events WHERE event_id = ?`;

    // 3. remove tag mappings for this event from the event/tag junction table
    const deleteEventTagsSql = `DELETE FROM event_tags WHERE event_id = ?`;

    // 4. delete the event record itself — must run last after all dependent rows are gone
    const deleteEventSql = `DELETE FROM events WHERE event_id = ?`;

    // step 1: delete activity rows for this event
    connection.query(deleteActivitySql, [eventId], (deleteActivityError) => {
      if (deleteActivityError) {
        console.error("Delete event activity error:", deleteActivityError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to delete event" });
      }

      // step 2: delete folder junction rows for this event
      connection.query(deleteFolderLinksSql, [eventId], (deleteFolderError) => {
        if (deleteFolderError) {
          console.error("Delete folder links error:", deleteFolderError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to delete event" });
        }

        // step 3: delete tag junction rows for this event
        connection.query(deleteEventTagsSql, [eventId], (deleteTagsError) => {
          if (deleteTagsError) {
            console.error("Delete event tags error:", deleteTagsError.message);
            connection.end();
            return res.status(500).json({ error: "Failed to delete event" });
          }

          // step 4: delete the event record itself
          connection.query(deleteEventSql, [eventId], (deleteEventError, deleteEventResult) => {
            if (deleteEventError) {
              console.error("Delete event error:", deleteEventError.message);
              connection.end();
              return res.status(500).json({ error: "Failed to delete event" });
            }

            connection.end();

            // check in case the row disappeared between the existence check and delete
            if ((deleteEventResult.affectedRows || 0) === 0) {
              return res.status(404).json({ error: "Event not found" });
            }

            return res.json({ message: "Event permanently deleted" });
          });
        });
      });
    });
  });
});


// POST /api/bookmarks - Saves bookmark
app.post("/api/bookmarks", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, event_id } = req.body;

  if (!email || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or event_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const checkSql = `
      SELECT activity_id
      FROM activity
      WHERE user_id = ? AND event_id = ? AND action = 'saved'
    `;

    connection.query(checkSql, [userId, event_id], (checkError, checkResults) => {
      if (checkError) {
        console.error("Check bookmark error:", checkError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to check bookmark" });
      }

      if (checkResults.length > 0) {
        connection.end();
        return res.json({ message: "Bookmark already exists" });
      }

      const insertSql = `
        INSERT INTO activity (user_id, event_id, action)
        VALUES (?, ?, 'saved')
      `;

      connection.query(insertSql, [userId, event_id], (insertError) => {
        if (insertError) {
          console.error("Insert bookmark error:", insertError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to save bookmark" });
        }

        res.json({ message: "Bookmark saved" });
        connection.end();
      });
    });
  });
});

// GET /api/bookmarks/:email/ - Gets saved events by user
app.get("/api/bookmarks/:email", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const sql = `
    SELECT
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region
    FROM activity a
    JOIN users u ON a.user_id = u.user_id
    JOIN events e ON a.event_id = e.event_id
    WHERE u.email = ? AND a.action = 'saved'
    ORDER BY a.activity_id DESC
  `;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("Fetch bookmarks error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to retrieve bookmarks" });
    }

    res.json(results);
    connection.end();
  });
});


// DELETE - /api/bookmarks/ - Removes bookmark
app.delete("/api/bookmarks", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, event_id } = req.body;

  if (!email || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or event_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const deleteSql = `
      DELETE FROM activity
      WHERE user_id = ? AND event_id = ? AND action = 'saved'
    `;

    connection.query(deleteSql, [userId, event_id], (deleteError) => {
      if (deleteError) {
        console.error("Delete bookmark error:", deleteError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to remove bookmark" });
      }

      res.json({ message: "Bookmark removed" });
      connection.end();
    });
  });
});

// GET - Retrieves bookmark folders by the user
app.get("/api/bookmark-folders/:email", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const sql = `
    SELECT bf.folder_id, bf.folder_name
    FROM bookmark_folders bf
    JOIN users u ON bf.user_id = u.user_id
    WHERE u.email = ?
    ORDER BY bf.created_at ASC
  `;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("Fetch folders error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch folders" });
    }

    res.json(results);
    connection.end();
  });
});

// POST - Creates a bookmark folder
app.post("/api/bookmark-folders", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, folder_name } = req.body;

  if (!email || !folder_name || folder_name.trim() === "") {
    connection.end();
    return res.status(400).json({ error: "Missing email or folder_name" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const insertSql = `
      INSERT INTO bookmark_folders (user_id, folder_name)
      VALUES (?, ?)
    `;

    connection.query(insertSql, [userId, folder_name.trim()], (insertError, insertResults) => {
      if (insertError) {
        console.error("Create folder error:", insertError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to create folder" });
      }

      res.json({
        folder_id: insertResults.insertId,
        folder_name: folder_name.trim()
      });
      connection.end();
    });
  });
});

// POST - Assigns event to bookmark folder
app.post("/api/bookmark-folders/assign", (req, res) => {
  const connection = mysql.createConnection(config);
  const { folder_id, event_id } = req.body;

  if (!folder_id || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing folder_id or event_id" });
  }

  const checkSql = `
    SELECT *
    FROM folder_events
    WHERE folder_id = ? AND event_id = ?
  `;

  connection.query(checkSql, [folder_id, event_id], (checkError, checkResults) => {
    if (checkError) {
      console.error("Check folder assignment error:", checkError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to check folder assignment" });
    }

    if (checkResults.length > 0) {
      connection.end();
      return res.json({ message: "Event already exists in this folder" });
    }

    const insertSql = `
      INSERT INTO folder_events (folder_id, event_id)
      VALUES (?, ?)
    `;

    connection.query(insertSql, [folder_id, event_id], (insertError) => {
      if (insertError) {
        console.error("Assign event error:", insertError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to assign event to folder" });
      }

      res.json({ message: "Event assigned to folder" });
      connection.end();
    });
  });
});

// GET - Retrieves events from a folder
app.get("/api/bookmark-folders/:folder_id/events", (req, res) => {
  const connection = mysql.createConnection(config);
  const folderId = req.params.folder_id;

  const sql = `
    SELECT
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region
    FROM folder_events fe
    JOIN events e ON fe.event_id = e.event_id
    WHERE fe.folder_id = ?
    ORDER BY e.event_date ASC
  `;

  connection.query(sql, [folderId], (error, results) => {
    if (error) {
      console.error("Fetch folder events error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch folder events" });
    }

    res.json(results);
    connection.end();
  });
});

// DELETE - Removes event from folder
app.delete("/api/bookmark-folders/assign", (req, res) => {
  const connection = mysql.createConnection(config);
  const { folder_id, event_id } = req.body;

  if (!folder_id || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing folder_id or event_id" });
  }

  const sql = `
    DELETE FROM folder_events
    WHERE folder_id = ? AND event_id = ?
  `;

  connection.query(sql, [folder_id, event_id], (error) => {
    if (error) {
      console.error("Remove event from folder error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to remove event from folder" });
    }

    res.json({ message: "Event moved back to general bookmarks" });
    connection.end();
  });
});

// DELETE - Removes event from folder
app.delete("/api/bookmark-folders/:folder_id", (req, res) => {
  const connection = mysql.createConnection(config);
  const folderId = req.params.folder_id;

  const sql = `
    DELETE FROM bookmark_folders
    WHERE folder_id = ?
  `;

  connection.query(sql, [folderId], (error) => {
    if (error) {
      console.error("Delete folder error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to delete folder" });
    }

    res.json({ message: "Folder deleted" });
    connection.end();
  });
});

// POST - Follows an organizer
app.post("/api/followed-organizers", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, organizer_id } = req.body;

  if (!email || !organizer_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or organizer_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const checkSql = `
      SELECT follow_id
      FROM followed_organizers
      WHERE user_id = ? AND organizer_id = ?
    `;

    connection.query(checkSql, [userId, organizer_id], (checkError, checkResults) => {
      if (checkError) {
        console.error("Check follow error:", checkError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to check follow status" });
      }

      if (checkResults.length > 0) {
        connection.end();
        return res.json({ message: "Organizer already bookmarked" });
      }

      const insertSql = `
        INSERT INTO followed_organizers (user_id, organizer_id)
        VALUES (?, ?)
      `;

      connection.query(insertSql, [userId, organizer_id], (insertError) => {
        if (insertError) {
          console.error("Follow organizer error:", insertError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to bookmark organizer" });
        }

        res.json({ message: "Organizer bookmarked" });
        connection.end();
      });
    });
  });
});

// DELETE - Unfollows an organizer
app.delete("/api/followed-organizers", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, organizer_id } = req.body;

  if (!email || !organizer_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or organizer_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find user error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const deleteSql = `
      DELETE FROM followed_organizers
      WHERE user_id = ? AND organizer_id = ?
    `;

    connection.query(deleteSql, [userId, organizer_id], (deleteError) => {
      if (deleteError) {
        console.error("Unfollow organizer error:", deleteError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to remove bookmarked organizer" });
      }

      res.json({ message: "Organizer removed" });
      connection.end();
    });
  });
});

// GET - Retrieves events from followed organizers
app.get("/api/followed-organizers/:email/events", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const sql = `
    SELECT
      e.event_id,
      e.title,
      e.description,
      e.event_date,
      e.event_time,
      e.end_date,
      e.end_time,
      e.location,
      e.university,
      e.region,
      organizer.user_id AS organizer_id,
      organizer.name AS organizer_name
    FROM followed_organizers fo
    JOIN users student ON fo.user_id = student.user_id
    JOIN users organizer ON fo.organizer_id = organizer.user_id
    JOIN events e ON organizer.user_id = e.organizer_id
    WHERE student.email = ?
    ORDER BY e.event_date ASC
  `;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("Fetch followed organizer events error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch followed organizer events" });
    }

    res.json(results);
    connection.end();
  });
});

app.get("/api/followed-organizers/:email", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const sql = `
    SELECT
      organizer.user_id AS organizer_id,
      organizer.name AS organizer_name
    FROM followed_organizers fo
    JOIN users student ON fo.user_id = student.user_id
    JOIN users organizer ON fo.organizer_id = organizer.user_id
    WHERE student.email = ?
    ORDER BY organizer.name ASC
  `;

  connection.query(sql, [email], (error, results) => {
    if (error) {
      console.error("Fetch bookmarked organizers error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to fetch bookmarked organizers" });
    }

    res.json(results);
    connection.end();
  });
});

app.get("/api/preferences/:email", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userErr, userResults) => {
    if (userErr) {
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const prefSql = `
      SELECT up.tag_id, t.tag_name
      FROM user_preferences up
      JOIN tags t ON up.tag_id = t.tag_id
      WHERE up.user_id = ?
      ORDER BY t.tag_name ASC
    `;

    connection.query(prefSql, [userId], (prefErr, prefResults) => {
      connection.end();
      if (prefErr) {
        return res.status(500).json({ error: "Failed to fetch preferences" });
      }
      res.json(prefResults);
    });
  });
});

app.post("/api/preferences", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, tag_ids } = req.body;

  if (!email || !Array.isArray(tag_ids)) {
    connection.end();
    return res.status(400).json({ error: "Missing email or tag_ids" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userErr, userResults) => {
    if (userErr) {
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const deleteSql = `DELETE FROM user_preferences WHERE user_id = ?`;

    connection.query(deleteSql, [userId], (deleteErr) => {
      if (deleteErr) {
        connection.end();
        return res.status(500).json({ error: "Failed to clear old preferences" });
      }

      if (tag_ids.length === 0) {
        connection.end();
        return res.json({ message: "Preferences cleared" });
      }

      const values = tag_ids.map(tagId => [userId, tagId]);
      const insertSql = `INSERT INTO user_preferences (user_id, tag_id) VALUES ?`;

      connection.query(insertSql, [values], (insertErr) => {
        connection.end();
        if (insertErr) {
          return res.status(500).json({ error: "Failed to save preferences" });
        }
        res.json({ message: "Preferences saved" });
      });
    });
  });
});

app.post("/api/register", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, event_id } = req.body;

  if (!email || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or event_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userErr, userResults) => {
    if (userErr) {
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const checkRegisteredSql = `
      SELECT activity_id
      FROM activity
      WHERE user_id = ? AND event_id = ? AND action = 'registered'
    `;

    connection.query(checkRegisteredSql, [userId, event_id], (checkErr, checkResults) => {
      if (checkErr) {
        connection.end();
        return res.status(500).json({ error: "Failed to check registration" });
      }

      if (checkResults.length > 0) {
        connection.end();
        return res.json({ message: "Already registered" });
      }

      const insertRegisteredSql = `
        INSERT INTO activity (user_id, event_id, action)
        VALUES (?, ?, 'registered')
      `;

      connection.query(insertRegisteredSql, [userId, event_id], (insertErr) => {
        if (insertErr) {
          connection.end();
          return res.status(500).json({ error: "Failed to register" });
        }

        const checkSavedSql = `
          SELECT activity_id
          FROM activity
          WHERE user_id = ? AND event_id = ? AND action = 'saved'
        `;

        connection.query(checkSavedSql, [userId, event_id], (savedErr, savedResults) => {
          if (savedErr) {
            connection.end();
            return res.status(500).json({ error: "Registered, but failed to check bookmark state" });
          }

          if (savedResults.length > 0) {
            connection.end();
            return res.json({ message: "Event registered successfully." });
          }

          const insertSavedSql = `
            INSERT INTO activity (user_id, event_id, action)
            VALUES (?, ?, 'saved')
          `;

          connection.query(insertSavedSql, [userId, event_id], (saveInsertErr) => {
            connection.end();

            if (saveInsertErr) {
              return res.status(500).json({ error: "Registered, but failed to save bookmark" });
            }

            res.json({ message: "Event registered successfully." });
          });
        });
      });
    });
  });
});

app.delete("/api/register", (req, res) => {
  const connection = mysql.createConnection(config);
  const { email, event_id } = req.body;

  if (!email || !event_id) {
    connection.end();
    return res.status(400).json({ error: "Missing email or event_id" });
  }

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userErr, userResults) => {
    if (userErr) {
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const deleteSql = `
      DELETE FROM activity
      WHERE user_id = ? AND event_id = ? AND action = 'registered'
    `;

    connection.query(deleteSql, [userId, event_id], (deleteErr) => {
      connection.end();
      if (deleteErr) {
        return res.status(500).json({ error: "Failed to unregister" });
      }
      res.json({ message: "Unregistered successfully" });
    });
  });
});

app.get("/api/registered/:email", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const findUserSql = `SELECT user_id FROM users WHERE email = ?`;

  connection.query(findUserSql, [email], (userErr, userResults) => {
    if (userErr) {
      connection.end();
      return res.status(500).json({ error: "Failed to find user" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const userId = userResults[0].user_id;

    const sql = `
      SELECT event_id
      FROM activity
      WHERE user_id = ? AND action = 'registered'`;

    connection.query(sql, [userId], (err, results) => {
      connection.end();
      if (err) {
        return res.status(500).json({ error: "Failed to fetch registrations" });
      }
      res.json(results.map(row => row.event_id));
    });
  });
});

app.get("/api/tags", (req, res) => {
  const connection = mysql.createConnection(config);

  const sql = `
    SELECT tag_id, tag_name
    FROM tags
    ORDER BY tag_name ASC`;

  connection.query(sql, (err, results) => {
    connection.end();

    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Failed to fetch tags" });
    }

    res.json(results);
  });
});

// POST /api/pending-events - organizer submits an event for admin review
app.post("/api/pending-events", (req, res) => {
  const connection = mysql.createConnection(config);

  const {
    email,
    title,
    description,
    event_date,
    event_time,
    end_date,
    end_time,
    location,
    university,
    region,
    capacity,
    tag_ids
  } = req.body;

  if (
    !email ||
    !title?.trim() ||
    !description?.trim() ||
    !event_date ||
    !event_time ||
    !location?.trim() ||
    !university ||
    !region
  ) {
    connection.end();
    return res.status(400).json({ error: "Missing required fields" });
  }

  const findUserSql = `
    SELECT user_id, role
    FROM users
    WHERE email = ?
    LIMIT 1
  `;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find organizer error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to verify organizer" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const organizer = userResults[0];

    if (organizer.role !== "organizer") {
      connection.end();
      return res.status(403).json({ error: "Only organizers can submit events" });
    }

    const insertSql = `
      INSERT INTO pending_events (
        organizer_id,
        title,
        description,
        event_date,
        event_time,
        location,
        university,
        region,
        end_date,
        end_time,
        capacity
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const parsedCapacity =
      capacity === "" || capacity === null || capacity === undefined
        ? null
        : Number(capacity);

    connection.query(
      insertSql,
      [
        organizer.user_id,
        title.trim(),
        description.trim(),
        event_date,
        event_time,
        location.trim(),
        university,
        region,
        end_date || null,
        end_time || null,
        Number.isNaN(parsedCapacity) ? null : parsedCapacity
      ],
      (insertError, insertResults) => {
        if (insertError) {
          console.error("Insert pending event error:", insertError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to submit event" });
        }

        const pendingEventId = insertResults.insertId;
        const cleanTagIds = Array.isArray(tag_ids)
          ? tag_ids.map((id) => Number(id)).filter((id) => Number.isInteger(id))
          : [];

        if (cleanTagIds.length === 0) {
          connection.end();
          return res.json({ message: "Event submitted successfully" });
        }

        const tagValues = cleanTagIds.map((tagId) => [pendingEventId, tagId]);

        connection.query(
          `INSERT INTO pending_event_tags (pending_event_id, tag_id) VALUES ?`,
          [tagValues],
          (tagError) => {
            if (tagError) {
              console.error("Insert pending event tags error:", tagError.message);
              connection.end();
              return res.status(500).json({ error: "Event submitted but tags failed to save" });
            }

            connection.end();
            return res.json({ message: "Event submitted successfully" });
          }
        );
      }
    );
  });
});

// GET /api/pending-events - fetch all organizer-submitted events waiting for review
app.get("/api/pending-events", (req, res) => {
  const connection = mysql.createConnection(config);

  const sql = `
    SELECT
      pe.pending_event_id,
      pe.title,
      pe.description,
      pe.event_date,
      pe.event_time,
      pe.end_date,
      pe.end_time,
      pe.location,
      pe.university,
      pe.region,
      pe.capacity,
      u.user_id AS organizer_id,
      u.name AS organizer_name,
      GROUP_CONCAT(DISTINCT t.tag_name ORDER BY t.tag_name SEPARATOR ', ') AS tags,
      GROUP_CONCAT(DISTINCT t.tag_id ORDER BY t.tag_id SEPARATOR ',') AS tag_ids
    FROM pending_events pe
    JOIN users u
      ON pe.organizer_id = u.user_id
    LEFT JOIN pending_event_tags pet
      ON pe.pending_event_id = pet.pending_event_id
    LEFT JOIN tags t
      ON pet.tag_id = t.tag_id
    GROUP BY
      pe.pending_event_id,
      pe.title,
      pe.description,
      pe.event_date,
      pe.event_time,
      pe.end_date,
      pe.end_time,
      pe.location,
      pe.university,
      pe.region,
      pe.capacity,
      u.user_id,
      u.name
    ORDER BY pe.created_at ASC
  `;

  connection.query(sql, (error, results) => {
    if (error) {
      console.error("Pending events query error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to retrieve pending events" });
    }

    res.json(results);
    connection.end();
  });
});

// POST /api/pending-events/:pendingEventId/approve - approve a pending event and make it live
app.post("/api/pending-events/:pendingEventId/approve", (req, res) => {
  const connection = mysql.createConnection(config);
  const pendingEventId = Number(req.params.pendingEventId);

  if (!Number.isInteger(pendingEventId) || pendingEventId <= 0) {
    connection.end();
    return res.status(400).json({ error: "Invalid pending_event_id" });
  }

  connection.query(
    `SELECT * FROM pending_events WHERE pending_event_id = ? LIMIT 1`,
    [pendingEventId],
    (findError, pendingResults) => {
      if (findError) {
        console.error("Find pending event error:", findError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to find pending event" });
      }

      if (pendingResults.length === 0) {
        connection.end();
        return res.status(404).json({ error: "Pending event not found" });
      }

      const event = pendingResults[0];

      const insertEventSql = `
        INSERT INTO events (
          title,
          description,
          event_date,
          event_time,
          location,
          organizer_id,
          university,
          region,
          end_date,
          end_time,
          capacity
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      connection.query(
        insertEventSql,
        [
          event.title,
          event.description,
          event.event_date,
          event.event_time,
          event.location,
          event.organizer_id,
          event.university,
          event.region,
          event.end_date,
          event.end_time,
          event.capacity
        ],
        (insertError, insertResults) => {
          if (insertError) {
            console.error("Insert approved event error:", insertError.message);
            connection.end();
            return res.status(500).json({ error: "Failed to approve pending event" });
          }

          const newEventId = insertResults.insertId;

          connection.query(
            `SELECT tag_id FROM pending_event_tags WHERE pending_event_id = ?`,
            [pendingEventId],
            (tagFetchError, tagResults) => {
              if (tagFetchError) {
                console.error("Fetch pending tags error:", tagFetchError.message);
                connection.end();
                return res.status(500).json({ error: "Event approved but tags failed to load" });
              }

              const finishCleanup = () => {
                connection.query(
                  `DELETE FROM pending_events WHERE pending_event_id = ?`,
                  [pendingEventId],
                  (deleteError) => {
                    if (deleteError) {
                      console.error("Delete pending event error:", deleteError.message);
                      connection.end();
                      return res.status(500).json({ error: "Event approved but cleanup failed" });
                    }

                    connection.end();
                    return res.json({ message: "Pending event approved", event_id: newEventId });
                  }
                );
              };

              if (tagResults.length === 0) {
                return finishCleanup();
              }

              const eventTagValues = tagResults.map((row) => [newEventId, row.tag_id]);

              connection.query(
                `INSERT INTO event_tags (event_id, tag_id) VALUES ?`,
                [eventTagValues],
                (eventTagError) => {
                  if (eventTagError) {
                    console.error("Insert approved event tags error:", eventTagError.message);
                    connection.end();
                    return res.status(500).json({ error: "Event approved but tags failed to save" });
                  }

                  finishCleanup();
                }
              );
            }
          );
        }
      );
    }
  );
});

// DELETE /api/pending-events/:pendingEventId - reject and remove a pending event
app.delete("/api/pending-events/:pendingEventId", (req, res) => {
  const connection = mysql.createConnection(config);
  const pendingEventId = Number(req.params.pendingEventId);

  if (!Number.isInteger(pendingEventId) || pendingEventId <= 0) {
    connection.end();
    return res.status(400).json({ error: "Invalid pending_event_id" });
  }

  connection.query(
    `DELETE FROM pending_events WHERE pending_event_id = ?`,
    [pendingEventId],
    (error, results) => {
      if (error) {
        console.error("Reject pending event error:", error.message);
        connection.end();
        return res.status(500).json({ error: "Failed to reject pending event" });
      }

      connection.end();

      if ((results.affectedRows || 0) === 0) {
        return res.status(404).json({ error: "Pending event not found" });
      }

      return res.json({ message: "Pending event rejected" });
    }
  );
});

// GET /api/my-events/:email - retrieves all approved + pending events submitted by the organizer
app.get("/api/my-events/:email", (req, res) => {
  const connection = mysql.createConnection(config);
  const email = req.params.email;

  const findUserSql = `
    SELECT user_id, role
    FROM users
    WHERE email = ?
    LIMIT 1
  `;

  connection.query(findUserSql, [email], (userError, userResults) => {
    if (userError) {
      console.error("Find organizer error:", userError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find organizer" });
    }

    if (userResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "User not found" });
    }

    const organizer = userResults[0];

    if (organizer.role !== "organizer") {
      connection.end();
      return res.status(403).json({ error: "Only organizers can view this page" });
    }

    const approvedSql = `
      SELECT
        e.event_id AS id,
        'approved' AS status,
        e.title,
        e.description,
        e.event_date,
        e.event_time,
        e.end_date,
        e.end_time,
        e.location,
        e.university,
        e.region,
        e.capacity,
        GROUP_CONCAT(DISTINCT t.tag_name ORDER BY t.tag_name SEPARATOR ', ') AS tags
      FROM events e
      LEFT JOIN event_tags et
        ON e.event_id = et.event_id
      LEFT JOIN tags t
        ON et.tag_id = t.tag_id
      WHERE e.organizer_id = ?
      GROUP BY
        e.event_id,
        e.title,
        e.description,
        e.event_date,
        e.event_time,
        e.end_date,
        e.end_time,
        e.location,
        e.university,
        e.region,
        e.capacity
    `;

    const pendingSql = `
      SELECT
        pe.pending_event_id AS id,
        'pending' AS status,
        pe.title,
        pe.description,
        pe.event_date,
        pe.event_time,
        pe.end_date,
        pe.end_time,
        pe.location,
        pe.university,
        pe.region,
        pe.capacity,
        GROUP_CONCAT(DISTINCT t.tag_name ORDER BY t.tag_name SEPARATOR ', ') AS tags
      FROM pending_events pe
      LEFT JOIN pending_event_tags pet
        ON pe.pending_event_id = pet.pending_event_id
      LEFT JOIN tags t
        ON pet.tag_id = t.tag_id
      WHERE pe.organizer_id = ?
      GROUP BY
        pe.pending_event_id,
        pe.title,
        pe.description,
        pe.event_date,
        pe.event_time,
        pe.end_date,
        pe.end_time,
        pe.location,
        pe.university,
        pe.region,
        pe.capacity
    `;

    connection.query(approvedSql, [organizer.user_id], (approvedError, approvedResults) => {
      if (approvedError) {
        console.error("Approved events query error:", approvedError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to fetch approved events" });
      }

      connection.query(pendingSql, [organizer.user_id], (pendingError, pendingResults) => {
        if (pendingError) {
          console.error("Pending events query error:", pendingError.message);
          connection.end();
          return res.status(500).json({ error: "Failed to fetch pending events" });
        }

        const combined = [...approvedResults, ...pendingResults].sort((a, b) => {
          const aDate = new Date(`${a.event_date}T${a.event_time || "00:00:00"}`);
          const bDate = new Date(`${b.event_date}T${b.event_time || "00:00:00"}`);
          return aDate - bDate;
        });

        res.json(combined);
        connection.end();
      });
    });
  });
});

app.delete("/api/my-events/pending/:pendingEventId", (req, res) => {
  const connection = mysql.createConnection(config);
  const pendingEventId = Number(req.params.pendingEventId);
  const email = String(req.body?.email || "").trim();

  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  if (!Number.isInteger(pendingEventId) || pendingEventId <= 0) {
    connection.end();
    return res.status(400).json({ error: "Invalid pending_event_id" });
  }

  const sql = `
    DELETE pe
    FROM pending_events pe
    JOIN users u ON pe.organizer_id = u.user_id
    WHERE pe.pending_event_id = ? AND u.email = ? AND u.role = 'organizer'
  `;

  connection.query(sql, [pendingEventId, email], (error, results) => {
    if (error) {
      console.error("Delete pending event error:", error.message);
      connection.end();
      return res.status(500).json({ error: "Failed to delete pending event" });
    }

    connection.end();

    if ((results.affectedRows || 0) === 0) {
      return res.status(404).json({ error: "Pending event not found" });
    }

    return res.json({ message: "Pending event deleted" });
  });
});

app.delete("/api/my-events/approved/:eventId", (req, res) => {
  const connection = mysql.createConnection(config);
  const eventId = Number(req.params.eventId);
  const email = String(req.body?.email || "").trim();

  if (!email) {
    connection.end();
    return res.status(400).json({ error: "Email is required" });
  }

  if (!Number.isInteger(eventId) || eventId <= 0) {
    connection.end();
    return res.status(400).json({ error: "Invalid event_id" });
  }

  const findSql = `
    SELECT e.event_id
    FROM events e
    JOIN users u ON e.organizer_id = u.user_id
    WHERE e.event_id = ? AND u.email = ? AND u.role = 'organizer'
    LIMIT 1
  `;

  connection.query(findSql, [eventId, email], (findError, findResults) => {
    if (findError) {
      console.error("Find organizer event error:", findError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find event" });
    }

    if (findResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "Event not found" });
    }

    const deleteActivitySql = `DELETE FROM activity WHERE event_id = ?`;
    const deleteFolderLinksSql = `DELETE FROM folder_events WHERE event_id = ?`;
    const deleteEventTagsSql = `DELETE FROM event_tags WHERE event_id = ?`;
    const deleteEventSql = `DELETE FROM events WHERE event_id = ?`;

    connection.beginTransaction((txError) => {
      if (txError) {
        connection.end();
        return res.status(500).json({ error: "Failed to delete event" });
      }

      connection.query(deleteActivitySql, [eventId], (activityError) => {
        if (activityError) {
          return connection.rollback(() => {
            connection.end();
            return res.status(500).json({ error: "Failed to delete event" });
          });
        }

        connection.query(deleteFolderLinksSql, [eventId], (folderError) => {
          if (folderError) {
            return connection.rollback(() => {
              connection.end();
              return res.status(500).json({ error: "Failed to delete event" });
            });
          }

          connection.query(deleteEventTagsSql, [eventId], (tagsError) => {
            if (tagsError) {
              return connection.rollback(() => {
                connection.end();
                return res.status(500).json({ error: "Failed to delete event" });
              });
            }

            connection.query(deleteEventSql, [eventId], (deleteError) => {
              if (deleteError) {
                return connection.rollback(() => {
                  connection.end();
                  return res.status(500).json({ error: "Failed to delete event" });
                });
              }

              connection.commit((commitError) => {
                if (commitError) {
                  return connection.rollback(() => {
                    connection.end();
                    return res.status(500).json({ error: "Failed to delete event" });
                  });
                }

                connection.end();
                return res.json({ message: "Event deleted successfully" });
              });
            });
          });
        });
      });
    });
  });
});

app.put("/api/my-events/pending/:pendingEventId", (req, res) => {
  const connection = mysql.createConnection(config);
  const pendingEventId = Number(req.params.pendingEventId);

  const {
    email,
    title,
    description,
    event_date,
    event_time,
    end_date,
    end_time,
    location,
    university,
    region,
    capacity,
    tag_ids
  } = req.body;

  if (!email || !title?.trim() || !description?.trim() || !event_date || !event_time || !location?.trim() || !university || !region) {
    connection.end();
    return res.status(400).json({ error: "Missing required fields" });
  }

  const updateSql = `
    UPDATE pending_events pe
    JOIN users u ON pe.organizer_id = u.user_id
    SET
      pe.title = ?,
      pe.description = ?,
      pe.event_date = ?,
      pe.event_time = ?,
      pe.end_date = ?,
      pe.end_time = ?,
      pe.location = ?,
      pe.university = ?,
      pe.region = ?,
      pe.capacity = ?
    WHERE pe.pending_event_id = ? AND u.email = ? AND u.role = 'organizer'
  `;

  const parsedCapacity =
    capacity === "" || capacity === null || capacity === undefined ? null : Number(capacity);

  connection.query(
    updateSql,
    [
      title.trim(),
      description.trim(),
      event_date,
      event_time,
      end_date || null,
      end_time || null,
      location.trim(),
      university,
      region,
      Number.isNaN(parsedCapacity) ? null : parsedCapacity,
      pendingEventId,
      email
    ],
    (updateError, updateResults) => {
      if (updateError) {
        console.error("Update pending event error:", updateError.message);
        connection.end();
        return res.status(500).json({ error: "Failed to update pending event" });
      }

      if ((updateResults.affectedRows || 0) === 0) {
        connection.end();
        return res.status(404).json({ error: "Pending event not found" });
      }

      connection.query(
        `DELETE FROM pending_event_tags WHERE pending_event_id = ?`,
        [pendingEventId],
        (deleteTagsError) => {
          if (deleteTagsError) {
            console.error("Delete pending tags error:", deleteTagsError.message);
            connection.end();
            return res.status(500).json({ error: "Event updated but tags failed to refresh" });
          }

          const cleanTagIds = Array.isArray(tag_ids)
            ? tag_ids.map((id) => Number(id)).filter((id) => Number.isInteger(id))
            : [];

          if (cleanTagIds.length === 0) {
            connection.end();
            return res.json({ message: "Pending event updated successfully" });
          }

          const tagValues = cleanTagIds.map((tagId) => [pendingEventId, tagId]);

          connection.query(
            `INSERT INTO pending_event_tags (pending_event_id, tag_id) VALUES ?`,
            [tagValues],
            (tagInsertError) => {
              if (tagInsertError) {
                console.error("Insert pending tags error:", tagInsertError.message);
                connection.end();
                return res.status(500).json({ error: "Event updated but tags failed to save" });
              }

              connection.end();
              return res.json({ message: "Pending event updated successfully" });
            }
          );
        }
      );
    }
  );
});

app.put("/api/my-events/approved/:eventId", (req, res) => {
  const connection = mysql.createConnection(config);
  const eventId = Number(req.params.eventId);

  const {
    email,
    title,
    description,
    event_date,
    event_time,
    end_date,
    end_time,
    location,
    university,
    region,
    capacity,
    tag_ids
  } = req.body;

  if (!email || !title?.trim() || !description?.trim() || !event_date || !event_time || !location?.trim() || !university || !region) {
    connection.end();
    return res.status(400).json({ error: "Missing required fields" });
  }

  const findSql = `
    SELECT e.event_id, e.organizer_id
    FROM events e
    JOIN users u ON e.organizer_id = u.user_id
    WHERE e.event_id = ? AND u.email = ? AND u.role = 'organizer'
    LIMIT 1
  `;

  connection.query(findSql, [eventId, email], (findError, findResults) => {
    if (findError) {
      console.error("Find approved event error:", findError.message);
      connection.end();
      return res.status(500).json({ error: "Failed to find event" });
    }

    if (findResults.length === 0) {
      connection.end();
      return res.status(404).json({ error: "Event not found" });
    }

    const organizerId = findResults[0].organizer_id;
    const parsedCapacity =
      capacity === "" || capacity === null || capacity === undefined ? null : Number(capacity);

    const insertPendingSql = `
      INSERT INTO pending_events (
        organizer_id,
        title,
        description,
        event_date,
        event_time,
        location,
        university,
        region,
        end_date,
        end_time,
        capacity
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    connection.beginTransaction((txError) => {
      if (txError) {
        connection.end();
        return res.status(500).json({ error: "Failed to update event" });
      }

      connection.query(
        insertPendingSql,
        [
          organizerId,
          title.trim(),
          description.trim(),
          event_date,
          event_time,
          location.trim(),
          university,
          region,
          end_date || null,
          end_time || null,
          Number.isNaN(parsedCapacity) ? null : parsedCapacity
        ],
        (insertError, insertResults) => {
          if (insertError) {
            return connection.rollback(() => {
              console.error("Insert edited pending event error:", insertError.message);
              connection.end();
              return res.status(500).json({ error: "Failed to send event back for review" });
            });
          }

          const pendingEventId = insertResults.insertId;
          const cleanTagIds = Array.isArray(tag_ids)
            ? tag_ids.map((id) => Number(id)).filter((id) => Number.isInteger(id))
            : [];

          const continueDeleteOriginal = () => {
            const deleteActivitySql = `DELETE FROM activity WHERE event_id = ?`;
            const deleteFolderLinksSql = `DELETE FROM folder_events WHERE event_id = ?`;
            const deleteEventTagsSql = `DELETE FROM event_tags WHERE event_id = ?`;
            const deleteEventSql = `DELETE FROM events WHERE event_id = ?`;

            connection.query(deleteActivitySql, [eventId], (activityError) => {
              if (activityError) {
                return connection.rollback(() => {
                  connection.end();
                  return res.status(500).json({ error: "Failed to update event" });
                });
              }

              connection.query(deleteFolderLinksSql, [eventId], (folderError) => {
                if (folderError) {
                  return connection.rollback(() => {
                    connection.end();
                    return res.status(500).json({ error: "Failed to update event" });
                  });
                }

                connection.query(deleteEventTagsSql, [eventId], (tagsError) => {
                  if (tagsError) {
                    return connection.rollback(() => {
                      connection.end();
                      return res.status(500).json({ error: "Failed to update event" });
                    });
                  }

                  connection.query(deleteEventSql, [eventId], (deleteError) => {
                    if (deleteError) {
                      return connection.rollback(() => {
                        connection.end();
                        return res.status(500).json({ error: "Failed to update event" });
                      });
                    }

                    connection.commit((commitError) => {
                      if (commitError) {
                        return connection.rollback(() => {
                          connection.end();
                          return res.status(500).json({ error: "Failed to update event" });
                        });
                      }

                      connection.end();
                      return res.json({
                        message: "Approved event edited and sent back for review",
                        pending_event_id: pendingEventId
                      });
                    });
                  });
                });
              });
            });
          };

          if (cleanTagIds.length === 0) {
            return continueDeleteOriginal();
          }

          const tagValues = cleanTagIds.map((tagId) => [pendingEventId, tagId]);

          connection.query(
            `INSERT INTO pending_event_tags (pending_event_id, tag_id) VALUES ?`,
            [tagValues],
            (tagInsertError) => {
              if (tagInsertError) {
                return connection.rollback(() => {
                  console.error("Insert edited pending tags error:", tagInsertError.message);
                  connection.end();
                  return res.status(500).json({ error: "Failed to save edited tags" });
                });
              }

              continueDeleteOriginal();
            }
          );
        }
      );
    });
  });
});

export { app };

// don’t start the server while Jest is running
if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => console.log(`Listening on port ${port}`));
}