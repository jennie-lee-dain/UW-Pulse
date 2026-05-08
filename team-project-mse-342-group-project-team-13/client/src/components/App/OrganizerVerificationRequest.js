import React, { useContext, useEffect, useState } from "react";
import { Box, Typography, Paper, Button, Alert, CircularProgress, Dialog, DialogTitle, DialogContent,DialogActions } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import ErrorIcon from "@mui/icons-material/Error";
import { FirebaseContext } from "../Firebase";

function OrganizerVerificationRequest() {
  const firebase = useContext(FirebaseContext);
  const currentUser = firebase?.auth?.currentUser;

  const [verificationStatus, setVerificationStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [message, setMessage] = useState("");

  // "info", "success", "error", "warning"
  const [messageType, setMessageType] = useState("info");

  // fetch verification status on component mount
  useEffect(() => {
    if (!currentUser?.email) {
      setLoading(false);
      return;
    }

    const fetchStatus = async () => {
      try {
        const response = await fetch(
          `/api/organizer-verification-request?email=${encodeURIComponent(currentUser.email)}`
        );
        const data = await response.json();

        if (response.ok) {
          setVerificationStatus(data);
        } else {
          setVerificationStatus(null);
        }
      } catch (error) {
        console.error("Error fetching verification status:", error);
        setVerificationStatus(null);
      } finally {
        setLoading(false);
      }
    };

    fetchStatus();
  }, [currentUser?.email]);

  // handle request submission
  const handleRequestVerification = async () => {
    setDialogOpen(false);
    setSubmitting(true);

    try {
      const response = await fetch("/api/organizer-verification-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: currentUser.email })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage("Verification request submitted successfully. An admin will review your request.");
        setMessageType("success");
        // refresh verification status
        setVerificationStatus({
          ...verificationStatus,
          status: "pending"
        });
      } else {
        setMessage(data.error || "Failed to submit verification request");
        setMessageType("error");
      }
    } catch (error) {
      console.error("Submit verification error:", error);
      setMessage("Could not submit verification request. Please try again.");
      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  };

  // show loading state
  if (loading) {
    return (
      <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  // user is not authenticated
  if (!currentUser?.email) {
    return (
      <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>
        <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
            Organizer Verification
          </Typography>
        </Box>
        <Box sx={{ px: { xs: 3, lg: 6 }, py: 4 }}>
          <Alert severity="error">Please Sign In To Request Organizer Verification.</Alert>
        </Box>
      </Box>
    );
  }

  const { role, status, requested_at, rejection_reason } = verificationStatus || {};

  return (
    <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>
      {/* Page header */}
      <Box sx={{
        borderBottom: "1px solid #e8e0dc",
        backgroundColor: "#fff",
        px: { xs: 3, lg: 6 },
        py: 3,
      }}>
        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
          Organizer Verification
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Request Verification To Unlock The Ability To Submit Events To The Platform.
        </Typography>
      </Box>

      <Box sx={{ px: { xs: 3, lg: 6 }, py: 4 }}>
        <Paper elevation={0} sx={{ p: 4, borderRadius: 3, border: "1px solid #e8e0dc", maxWidth: 650 }}>

          {/* already an organizer */}
          {(role === "organizer" || role === "admin") && (
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                <CheckCircleIcon sx={{ fontSize: 32, color: "success.main" }} />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Account Verified
                </Typography>
              </Box>
              <Typography color="text.secondary" sx={{ mb: 3 }}>
                Your Account Has Been Verified As An Organizer. You Can Now Submit Events To The Platform.
              </Typography>
              <Alert severity="info">
                Navigate To The "Submit Event" Option In The Navigation Bar To Create And Submit New Events.
              </Alert>
            </Box>
          )}

          {/* not an organizer - show verification options */}
          {role === "student" && (
            <Box>
              {message && (
                <Alert severity={messageType} sx={{ mb: 3 }}>
                  {message}
                </Alert>
              )}

              {/* pending verification */}
              {status === "pending" && (
                <Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                    <HourglassEmptyIcon sx={{ fontSize: 32, color: "warning.main" }} />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      Verification Pending
                    </Typography>
                  </Box>
                  <Typography color="text.secondary" sx={{ mb: 1 }}>
                    Your Verification Request Was Submitted On{" "}
                    <strong>
                      {requested_at
                        ? new Date(
                            typeof requested_at === "number" && requested_at < 10000000000
                              ? requested_at * 1000
                              : requested_at
                          ).toLocaleDateString()
                        : "Unknown Date"}
                    </strong>.
                  </Typography>
                  <Typography color="text.secondary" sx={{ mb: 3 }}>
                    An Administrator Will Review Your Request Soon. You'll Be Notified Once Your Account Is Verified.
                  </Typography>
                  <Alert severity="info">
                    The Verification Process Typically Takes 1-2 Business Days.
                  </Alert>
                </Box>
              )}

              {/* rejected verification */}
              {status === "rejected" && (
                <Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                    <ErrorIcon sx={{ fontSize: 32, color: "error.main" }} />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      Verification Rejected
                    </Typography>
                  </Box>
                  {rejection_reason && (
                    <Paper elevation={0} sx={{ p: 2, backgroundColor: "#ffebee", borderRadius: 2, mb: 3 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: "error.main", mb: 0.5 }}>
                        Reason:
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {rejection_reason}
                      </Typography>
                    </Paper>
                  )}
                  <Typography color="text.secondary" sx={{ mb: 3 }}>
                    You Can Submit Another Verification Request. Please Ensure All Information Is Accurate Before Resubmitting.
                  </Typography>
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={() => setDialogOpen(true)}
                    disabled={submitting}
                  >
                    {submitting ? <CircularProgress size={24} sx={{ mr: 1 }} /> : null}
                    Request Verification Again
                  </Button>
                </Box>
              )}

              {/* no verification request yet */}
              {!status && (
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                    Ready to become an event organizer?
                  </Typography>
                  <Typography color="text.secondary" sx={{ mb: 3 }}>
                    Send A Verification Request To The Admin Team. They Will Review Your Account And Either Approve Or Reject Your Request.
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 3, fontWeight: 500 }}>
                    What Happens After You Request Verification:
                  </Typography>
                  <Box component="ul" sx={{ pl: 2, mb: 3 }}>
                    <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      Your Account Details Will Be Reviewed By An Administrator
                    </Typography>
                    <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      You'll Be Notified Within 1-2 Business Days
                    </Typography>
                    <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      Once Approved, You'll See The "Submit Event" Option In The Navigation Bar
                    </Typography>
                  </Box>
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={() => setDialogOpen(true)}
                    disabled={submitting}
                    size="large"
                  >
                    {submitting ? <CircularProgress size={24} sx={{ mr: 1 }} /> : null}
                    Request Organizer Verification
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </Paper>
      </Box>

      {/* confirmation dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)}>
        <DialogTitle>Request Organizer Verification?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mt: 2 }}>
            By Requesting Verification, You Are Confirming That You Intend To Use This Account To Organize And Submit Events To The WR Pulse Platform. Your Request Will Be Reviewed By An Administrator.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleRequestVerification}
            variant="contained"
            color="primary"
            disabled={submitting}
          >
            {submitting ? <CircularProgress size={24} /> : "Submit Request"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default OrganizerVerificationRequest;
