import React, { useState, useContext } from "react";
import {Alert, Box, Tabs, Tab, TextField, Button, Typography, Container, Paper, Stack, Divider, Checkbox, FormControlLabel, FormGroup, Link } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { FirebaseContext } from "../Firebase";

// signup/login page component
function SignupLoginPage() {

  // state variables
  const [value, setValue] = useState("student-signin");
  const [userType, setUserType] = useState("student"); // "student" or "organizer"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [preferences, setPreferences] = useState([]);
  const [resetSent, setResetSent] = useState(false);

  const navigate = useNavigate();
  const firebase = useContext(FirebaseContext);

  // helper function
  const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  // --- SIGN IN ---
  const handleSignIn = async () => {
    setError("");
    if (!isValidEmail(email)) {
      setError("Please Enter A Valid Email Address.");
      return;
    }
    try {
      await firebase.doSignInWithEmailAndPassword(email, password);

      // after successful Firebase auth, verify the user's role matches the tab they're using
      try {
        const response = await fetch(`/api/user-details?email=${encodeURIComponent(email)}`);
        const data = await response.json();

        if (response.ok) {
          const userDatabaseRole = data.role || "student";

          // special case: allow admin@wrpulse.com through organizer tab regardless
          if (email === "admin@wrpulse.com" && userType === "organizer") {
            navigate("/events");
            return;
          }

          // check if the user's database role matches the tab they're trying to sign in from
          // organizer tab allows both organizer and admin roles
          if (userType === "organizer" && userDatabaseRole !== "organizer" && userDatabaseRole !== "admin") {
            setError("This account does not have organizer privileges. Please sign in using the Student portal.");
            // sign them out since they shouldn't be logged in
            await firebase.doSignOut();
            return;
          }

          // student tab only allows student role
          if (userType === "student" && userDatabaseRole !== "student") {
            setError("This account is an organizer account. Please sign in using the Organizer portal.");
            // sign them out since they shouldn't be logged in
            await firebase.doSignOut();
            return;
          }

          // role matches, allow login
          navigate("/events");
        } else {
          // user not found in database after successful Firebase auth - shouldn't happen
          setError("Your account could not be found in the system. Please contact support.");
          await firebase.doSignOut();
        }
      } catch (roleCheckError) {
        console.error("Role verification failed:", roleCheckError);
        setError("Could not verify your account permissions. Please try again.");
        await firebase.doSignOut();
      }
    } catch (err) {
      // handle explicit "user-not-found" error from Firebase
      if (err?.code === "auth/user-not-found") {
        setError("This account doesn't exist.");
        return;
      }

      // firebase returns generic "invalid-credential" errors for both wrong passwords
      // and deleted accounts. Check the database to provide a clearer message when
      // an account has been deleted.
      if (err?.code === "auth/invalid-credential") {
        try {
          // query the database to check if user exists in SQL
          const response = await fetch(`/api/users/exists?email=${encodeURIComponent(email)}`);
          const data = await response.json();
          // if user doesn't exist in SQL, account doesn't exist in the platform
          if (response.ok && data?.exists === false) {
            setError("This account doesn't exist.");
            return;
          }
        } catch (lookupError) {
          // if lookup fails, fall back to generic error message
          console.error("User existence lookup failed:", lookupError);
        }
      }

      // default error message for failed authentication
      setError("Invalid Email Or Password.");
    }
  };

  // --- PASSWORD RESET ---
  const handlePasswordReset = async () => {
    if (!isValidEmail(email)) {
      setError("Please Enter Your Email Address First.");
      return;
    }
    try {
      await firebase.doPasswordReset(email);
      setResetSent(true);
      setError("");
    } catch (err) {
      setError("Could Not Send Reset Email. Please Check The Email Address.");
    }
  };

  // --- SIGN UP ---
  const handleSignUp = async () => {
    setError("");
    if (!isValidEmail(email)) {
      setError("Please Enter A Valid Email Address.");
      return;
    }
    if (password.length < 6) {
      setError("Password Must Be At Least 6 Characters.");
      return;
    }

    try {
      // create the user in Firebase
      await firebase.doCreateUserWithEmailAndPassword(email, password);

      // save the user's name and email to the database
      await fetch("/api/users/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, role: userType })
      });

      // save preferences after successful signup (students only)
      if (userType === "student") {
        await fetch("/api/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            tag_ids: preferences
          })
        });
      }

      navigate("/events");
    } catch (err) {
      setError("An Account With This Email Already Exists.");
      console.error(err);
    }
  };

  // handle preference selection
  const handlePreferenceChange = (pref) => {
    if (preferences.includes(pref)) {
      setPreferences(preferences.filter(p => p !== pref));
    } else {
      setPreferences([...preferences, pref]);
    }
  };

  // reset form when switching between student/organizer
  const switchUserType = (newType) => {
    setUserType(newType);
    setValue(`${newType}-signin`);
    setEmail("");
    setPassword("");
    setName("");
    setError("");
    setPreferences([]);
    setResetSent(false);
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center" }}>
      <Container maxWidth="sm">
        <Paper elevation={4} sx={{ p: 4, borderRadius: 3 }}>
          <Typography variant="h4" align="center" gutterBottom>
            {userType === "student" ? "Student Portal" : "Organizer Portal"}
          </Typography>

          {/* user type selection */}
          <Box sx={{ display: "flex", gap: 1, mb: 3, justifyContent: "center" }}>
            <Button
              variant={userType === "student" ? "contained" : "outlined"}
              onClick={() => switchUserType("student")}
              sx={{ flex: 1 }}
            >
              Student
            </Button>
            <Button
              variant={userType === "organizer" ? "contained" : "outlined"}
              onClick={() => switchUserType("organizer")}
              sx={{ flex: 1 }}
            >
              Organizer
            </Button>
          </Box>

          <Tabs
            value={value}
            onChange={(e, newValue) => setValue(newValue)}
            centered
            textColor="primary"
            indicatorColor="primary"
            sx={{ mb: 2 }}
          >
            <Tab value={`${userType}-signin`} label="Sign In" />
            <Tab value={`${userType}-signup`} label="Sign Up" />
          </Tabs>

          <Divider sx={{ mb: 3 }} />

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          {/* --- SIGN IN FORM --- */}
          {value === `${userType}-signin` && (
            <Stack spacing={2.5}>
              <TextField
                fullWidth label="Email" placeholder="WatIAm@uwaterloo.ca"
                InputLabelProps={{ shrink: true }}
                value={email} onChange={(e) => setEmail(e.target.value)}
              />
              <TextField
                fullWidth label="Password" type="password" placeholder="Enter your password"
                InputLabelProps={{ shrink: true }}
                value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <FormControlLabel control={<Checkbox />} label="Remember me" />

              {resetSent && (
                <Alert severity="success">Password Reset Email Sent! Check Your Inbox.</Alert>
              )}

              <Button variant="contained" size="large" onClick={handleSignIn}>
                Sign In
              </Button>
              <Typography variant="body2" align="center">
                <Link component="button" onClick={handlePasswordReset}>
                  Forgot Your Password?
                </Link>
              </Typography>
              <Typography variant="body2" align="center">
                Don't Have An Account?{" "}
                <Link component="button" onClick={() => setValue(`${userType}-signup`)}>Sign Up</Link>
              </Typography>
            </Stack>
          )}

          {/* --- SIGN UP FORM --- */}
          {value === `${userType}-signup` && (
            <Stack spacing={2}>
              <TextField
                fullWidth label="Full Name" placeholder="John Doe"
                InputLabelProps={{ shrink: true }}
                value={name} onChange={(e) => setName(e.target.value)}
              />
              <TextField
                fullWidth label="Email" placeholder="WatIAm@uwaterloo.ca"
                InputLabelProps={{ shrink: true }}
                value={email} onChange={(e) => setEmail(e.target.value)}
              />
              <TextField
                fullWidth label="Password" type="password" placeholder="Min 6 characters"
                InputLabelProps={{ shrink: true }}
                value={password} onChange={(e) => setPassword(e.target.value)}
              />

              {/* event preferences for students only */}
              {userType === "student" && (
                <>
                  <Typography variant="subtitle1" sx={{ mt: 1 }}>Select Your Event Interests:</Typography>
                  <FormGroup>
                    <FormControlLabel
                      control={<Checkbox onChange={() => handlePreferenceChange("Tech")} />}
                      label="Tech"
                    />
                    <FormControlLabel
                      control={<Checkbox onChange={() => handlePreferenceChange("Career")} />}
                      label="Career"
                    />
                    <FormControlLabel
                      control={<Checkbox onChange={() => handlePreferenceChange("Social")} />}
                      label="Social"
                    />
                  </FormGroup>
                </>
              )}

              <Button variant="contained" size="large" onClick={handleSignUp}>
                Create Account
              </Button>
              <Typography variant="body2" align="center">
                Already Have An Account?{" "}
                <Link component="button" onClick={() => setValue(`${userType}-signin`)}>Sign In</Link>
              </Typography>
            </Stack>
          )}

        </Paper>
      </Container>
    </Box>
  );
}

export default SignupLoginPage;