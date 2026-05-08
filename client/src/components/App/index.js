// import react and routing components
import React, { useState, useEffect, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import PrivateRoute from '../Navigation/PrivateRoute';
import { FirebaseContext } from '../Firebase';

import AuthPage from "./SignupLoginPage";
import SubmitEvent from "./SubmitEvent";
import MyEvents from "./MyEvents";
import EventFeed from "./EventFeed";
import Dashboard from "./Dashboard";
import Bookmarks from "./Bookmarks";
import FollowedOrganizers from "./FollowedOrganizers";
import Calendar from "./Calendar";
import ReportedEvents from "./ReportedEvents";
import PendingEventsModeration from "./PendingEventsModeration";
import OrganizerVerificationRequest from "./OrganizerVerificationRequest";
import lightTheme from "./theme";
import MyAppBar from "./AppBar";

import { CssBaseline } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";

// hardcoded admin email; only this user can access the reported events page
export const admin_signin = "admin@wrpulse.com";

// main app component
const App = () => {

  // firebase auth state
  const [authUser, setAuthUser] = useState(null);
  const [userRole, setUserRole] = useState("student");
  const firebase = useContext(FirebaseContext);

  useEffect(() => {
    if (firebase) {
      const listener = firebase.auth.onAuthStateChanged(user => {
        if (user) {
          setAuthUser(user);
        } else {
          setAuthUser(null);
          setUserRole("student");
        }
      });

      // cleanup listener on unmount
      return () => listener();
    }
  }, [firebase]);

  useEffect(() => {
    if (!authUser?.email) {
      setUserRole("student");
      return;
    }

    let cancelled = false;

    const loadUserRole = async () => {
      try {
        const response = await fetch(`/api/user-details?email=${encodeURIComponent(authUser.email)}`);
        const data = await response.json();

        if (!cancelled) {
          setUserRole(data?.role || "student");
        }
      } catch (error) {
        if (!cancelled) {
          setUserRole("student");
        }
      }
    };

    loadUserRole();

    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const authenticated = !!authUser;

  // check if the currently logged-in user is an admin
  // used to control both navbar visibility and route-level access to moderation UI
  const isAdmin = !!authUser && (authUser.email === admin_signin || userRole === "admin");
  const isOrganizer = userRole === "organizer";

  return (
    <ThemeProvider theme={lightTheme}>
      {/* CssBaseline normalizes browser default styles */}
      <CssBaseline />

      <Router>
        <Routes>

          {/* login/signup page — no AppBar on purpose */}
          <Route path="/" element={<AuthPage />} />

          {/* event feed page */}
          <Route
            path="/events"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                <>
                  <MyAppBar userRole={userRole} />
                  <EventFeed />
                </>
              </PrivateRoute>
            }
          />

          {/* calendar page */}
          <Route
            path="/calendar"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                <>
                  <MyAppBar userRole={userRole} />
                  <Calendar />
                </>
              </PrivateRoute>
            }
          />

          <Route
            path="/submit-event"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                {isOrganizer ? (
                  <>
                    <MyAppBar userRole={userRole} />
                    <SubmitEvent />
                  </>
                ) : (
                  <Navigate to="/events" replace />
                )}
              </PrivateRoute>
            }
          />

          <Route
            path="/my-events"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                {isOrganizer ? (
                  <>
                    <MyAppBar isAdmin={isAdmin} isOrganizer={isOrganizer} />
                    <MyEvents />
                  </>
                ) : (
                  <Navigate to="/events" replace />
                )}
              </PrivateRoute>
            }
          />

          {/* pending events moderation page - only accessible to admin users */}
          <Route
            path="/pending-events-moderation"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                {isAdmin ? (
                  <>
                    <MyAppBar userRole={userRole} />
                    <PendingEventsModeration />
                  </>
                ) : (
                  // keep non-admin users on standard event browsing flow
                  <Navigate to="/events" replace />
                )}
              </PrivateRoute>
            }
          />

          {/* bookmarks page */}
          <Route
            path="/bookmarks"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                <>
                  <MyAppBar userRole={userRole} />
                  <Bookmarks />
                </>
              </PrivateRoute>
            }
          />

          {/* followed organizers page */}
          <Route
            path="/followed-organizers"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                <>
                  <MyAppBar userRole={userRole} />
                  <FollowedOrganizers />
                </>
              </PrivateRoute>
            }
          />

          {/* dashboard page */}
          <Route
            path="/dashboard"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                <>
                  <MyAppBar userRole={userRole} />
                  <Dashboard />
                </>
              </PrivateRoute>
            }
          />

          {/* reported events page — only accessible to admin users */}
          {/* this route implements the stories' admin-only moderation panel */}
          {/* non-admins who try to visit /reported-events directly get redirected to /events */}
          <Route
            path="/reported-events"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                {/* secondary guard: even authenticated users must pass admin check */}
                {isAdmin ? (
                  <>
                    <MyAppBar userRole={userRole} />
                    <ReportedEvents />
                  </>
                ) : (
                  // keep non-admin users on standard event browsing flow
                  <Navigate to="/events" replace />
                )}
              </PrivateRoute>
            }
          />

          {/* organizer verification request page */}
          <Route
            path="/request-verification"
            element={
              <PrivateRoute authenticated={authenticated} authUser={authUser}>
                <>
                  <MyAppBar userRole={userRole} />
                  <OrganizerVerificationRequest />
                </>
              </PrivateRoute>
            }
          />

        </Routes>
      </Router>
    </ThemeProvider>
  );
};

// export the app component
export default App;