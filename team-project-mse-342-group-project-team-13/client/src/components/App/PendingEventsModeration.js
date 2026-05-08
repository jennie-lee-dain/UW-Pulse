import React, { useEffect, useState } from "react";
import { Typography, Box, Paper, Chip, Divider, CircularProgress, Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, Tabs, Tab, TextField } from "@mui/material";

// icons for visual context in the ui
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PersonIcon from "@mui/icons-material/Person";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";

// converts iso date strings to a readable format like "Mar 11, 2026"
const formatDate = (raw) => {
    if (!raw) return "Date TBD";
    const d = new Date(raw);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

// converts a 24h time string like "18:00:00" into 12h format like "6:00 PM"
const formatTime = (time) => {
    if (!time) return null;
    const [h, m] = time.split(":");
    const date = new Date();
    date.setHours(+h, +m);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

// admin moderation panel for reviewing and approving/rejecting pending events and verification requests
function PendingEventsModeration() {
    const [pendingEvents, setPendingEvents] = useState([]);
    const [pendingVerifications, setPendingVerifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedTab, setSelectedTab] = useState(0);
    const [confirmDialog, setConfirmDialog] = useState({ open: false, itemId: null, itemName: "", action: null, type: null });
    const [rejectionReason, setRejectionReason] = useState("");

    // fetch all pending events and verifications from the api when the component mounts
    useEffect(() => {
        const fetchPendingItems = async () => {
            try {
                const [eventsRes, verificationsRes] = await Promise.all([
                    fetch("/api/pending-events"),
                    fetch("/api/pending-verifications")
                ]);

                const eventsData = await eventsRes.json();
                const verificationsData = await verificationsRes.json();

                setPendingEvents(Array.isArray(eventsData) ? eventsData : []);
                setPendingVerifications(Array.isArray(verificationsData) ? verificationsData : []);
                setLoading(false);
            } catch (error) {
                console.error("Error fetching pending items:", error);
                setPendingEvents([]);
                setPendingVerifications([]);
                setLoading(false);
            }
        };
        fetchPendingItems();
    }, []);

    const handleApproveEvent = async (eventId) => {
        try {
            const response = await fetch(`/api/pending-events/${eventId}/approve`, {
                method: "POST"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to approve event");
            }

            setPendingEvents((prev) => prev.filter((event) => event.pending_event_id !== eventId));
            setConfirmDialog({ open: false, itemId: null, itemName: "", action: null, type: null });
        } catch (error) {
            console.error("Approve pending event error:", error);
            window.alert(error.message || "Could not approve this event.");
        }
    };

    const handleRejectEvent = async (eventId) => {
        try {
            const response = await fetch(`/api/pending-events/${eventId}`, {
                method: "DELETE"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to reject event");
            }

            setPendingEvents((prev) => prev.filter((event) => event.pending_event_id !== eventId));
            setConfirmDialog({ open: false, itemId: null, itemName: "", action: null, type: null });
        } catch (error) {
            console.error("Reject pending event error:", error);
            window.alert(error.message || "Could not reject this event.");
        }
    };

    // handle verification approval
    const handleApproveVerification = async (verificationId) => {
        try {
            const response = await fetch(`/api/organizer-verification-request/${verificationId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "approved" })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to approve verification");
            }

            setPendingVerifications((prev) => prev.filter((v) => v.verification_id !== verificationId));
            setConfirmDialog({ open: false, itemId: null, itemName: "", action: null, type: null });
            setRejectionReason("");
        } catch (error) {
            console.error("Approve verification error:", error);
            window.alert(error.message || "Could not approve this verification.");
        }
    };

    // handle verification rejection
    const handleRejectVerification = async (verificationId) => {
        try {
            const response = await fetch(`/api/organizer-verification-request/${verificationId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "rejected", rejection_reason: rejectionReason })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to reject verification");
            }

            setPendingVerifications((prev) => prev.filter((v) => v.verification_id !== verificationId));
            setConfirmDialog({ open: false, itemId: null, itemName: "", action: null, type: null });
            setRejectionReason("");
        } catch (error) {
            console.error("Reject verification error:", error);
            window.alert(error.message || "Could not reject this verification.");
        }
    };

    // open confirmation dialog
    const openConfirmDialog = (itemId, itemName, action, type = "event") => {
        setConfirmDialog({ open: true, itemId, itemName, action, type });
        setRejectionReason("");
    };

    // close confirmation dialog
    const closeConfirmDialog = () => {
        setConfirmDialog({ open: false, itemId: null, itemName: "", action: null, type: null });
        setRejectionReason("");
    };

    // handle dialog action
    const handleDialogAction = () => {
        if (confirmDialog.type === "event") {
            if (confirmDialog.action === "approve") {
                handleApproveEvent(confirmDialog.itemId);
            } else if (confirmDialog.action === "reject") {
                handleRejectEvent(confirmDialog.itemId);
            }
        } else if (confirmDialog.type === "verification") {
            if (confirmDialog.action === "approve") {
                handleApproveVerification(confirmDialog.itemId);
            } else if (confirmDialog.action === "reject") {
                handleRejectVerification(confirmDialog.itemId);
            }
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

            {/* page header with title */}
            <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
                <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
                    Moderation Panel
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Review And Manage Pending Events And Organizer Verification Requests
                </Typography>
            </Box>

            {/* tabs for switching between events and verifications */}
            <Box sx={{ backgroundColor: "#fff", borderBottom: "1px solid #e8e0dc" }}>
                <Tabs
                    value={selectedTab}
                    onChange={(event, newValue) => setSelectedTab(newValue)}
                    sx={{ px: { xs: 3, lg: 6 } }}
                >
                    <Tab label={`Pending Events (${pendingEvents.length})`} />
                    <Tab label={`Verification Requests (${pendingVerifications.length})`} />
                </Tabs>
            </Box>

            <Box sx={{ px: { xs: 3, lg: 6 }, py: 3 }}>

                {/* tab 1: pending events */}
                {selectedTab === 0 && (
                    <>
                        {/* empty state is shown when there are no pending events */}
                        {pendingEvents.length === 0 ? (
                            <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
                                <Typography variant="h6" color="text.secondary" fontWeight={500}>No pending events</Typography>
                                <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>
                                    Events submitted by organizers will appear here.
                                </Typography>
                            </Paper>
                        ) : (
                            // main list of pending event cards
                            <Stack spacing={2}>
                                {pendingEvents.map((event) => (
                                    <Paper key={event.pending_event_id} elevation={0} sx={{ p: 2.5, borderRadius: 3, border: "1px solid #e8e0dc" }}>

                                        {/* top row: event title and organizer info */}
                                        <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap", mb: 2 }}>
                                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                                <Typography sx={{ fontSize: "1rem", fontWeight: 700, lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                                                    {event.title}
                                                </Typography>
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.5 }}>
                                                    <PersonIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                                                    <Typography variant="caption" color="text.secondary">
                                                        By {event.organizer_name}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                            {event.university && (
                                                <Chip label={event.university} size="small" sx={{
                                                    fontSize: "0.65rem", fontWeight: 700,
                                                    backgroundColor: "#fdf0ee",
                                                    color: "text.primary", flexShrink: 0,
                                                }} />
                                            )}
                                        </Box>

                                        {/* description */}
                                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.5 }}>
                                            {event.description}
                                        </Typography>

                                        <Divider sx={{ my: 2 }} />

                                        {/* event details row - date, time, location */}
                                        <Stack spacing={1} sx={{ mb: 2 }}>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                <CalendarTodayIcon sx={{ fontSize: 14, color: "primary.main" }} />
                                                <Typography variant="caption" color="text.secondary">
                                                    {formatDate(event.event_date)}
                                                </Typography>
                                            </Box>
                                            {event.event_time && (
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                    <AccessTimeIcon sx={{ fontSize: 14, color: "primary.main" }} />
                                                    <Typography variant="caption" color="text.secondary">
                                                        {formatTime(event.event_time)}{event.end_time ? ` – ${formatTime(event.end_time)}` : ""}
                                                    </Typography>
                                                </Box>
                                            )}
                                            {event.location && (
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                    <LocationOnIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                                                    <Typography variant="caption" color="text.secondary" noWrap>
                                                        {event.location}
                                                    </Typography>
                                                </Box>
                                            )}
                                        </Stack>

                                        {/* tags */}
                                        {event.tags && (
                                            <Box sx={{ mb: 2, display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                                                {event.tags.split(",").map((tag, idx) => (
                                                    <Chip
                                                        key={idx}
                                                        label={tag.trim()}
                                                        size="small"
                                                        variant="outlined"
                                                        sx={{ fontSize: "0.65rem" }}
                                                    />
                                                ))}
                                            </Box>
                                        )}

                                        {/* action buttons row */}
                                        <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
                                            <Button
                                                variant="outlined"
                                                color="error"
                                                size="small"
                                                startIcon={<CancelIcon />}
                                                onClick={() => openConfirmDialog(event.pending_event_id, event.title, "reject", "event")}
                                            >
                                                Reject
                                            </Button>
                                            <Button
                                                variant="contained"
                                                color="success"
                                                size="small"
                                                startIcon={<CheckCircleIcon />}
                                                onClick={() => openConfirmDialog(event.pending_event_id, event.title, "approve", "event")}
                                            >
                                                Approve
                                            </Button>
                                        </Box>

                                    </Paper>
                                ))}
                            </Stack>
                        )}
                    </>
                )}

                {/* tab 2: verification requests */}
                {selectedTab === 1 && (
                    <>
                        {pendingVerifications.length === 0 ? (
                            <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
                                <Typography variant="h6" color="text.secondary" fontWeight={500}>No pending verification requests</Typography>
                                <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>
                                    Verification requests from students will appear here.
                                </Typography>
                            </Paper>
                        ) : (
                            <Stack spacing={2}>
                                {pendingVerifications.map((verification) => (
                                    <Paper key={verification.verification_id} elevation={0} sx={{ p: 2.5, borderRadius: 3, border: "1px solid #e8e0dc" }}>

                                        {/* top row: user name and email */}
                                        <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap", mb: 2 }}>
                                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                    <VerifiedUserIcon sx={{ fontSize: 20, color: "primary.main" }} />
                                                    <Typography sx={{ fontSize: "1rem", fontWeight: 700, lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                                                        {verification.name}
                                                    </Typography>
                                                </Box>
                                                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: "block" }}>
                                                    {verification.email}
                                                </Typography>
                                            </Box>
                                        </Box>

                                        <Divider sx={{ my: 2 }} />

                                        {/* request details */}
                                        <Stack spacing={1} sx={{ mb: 2 }}>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                <CalendarTodayIcon sx={{ fontSize: 14, color: "primary.main" }} />
                                                <Typography variant="caption" color="text.secondary">
                                                    Requested on {formatDate(verification.requested_at)}
                                                </Typography>
                                            </Box>
                                        </Stack>

                                        {/* action buttons row */}
                                        <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
                                            <Button
                                                variant="outlined"
                                                color="error"
                                                size="small"
                                                startIcon={<CancelIcon />}
                                                onClick={() => openConfirmDialog(verification.verification_id, verification.name, "reject", "verification")}
                                            >
                                                Reject
                                            </Button>
                                            <Button
                                                variant="contained"
                                                color="success"
                                                size="small"
                                                startIcon={<CheckCircleIcon />}
                                                onClick={() => openConfirmDialog(verification.verification_id, verification.name, "approve", "verification")}
                                            >
                                                Approve
                                            </Button>
                                        </Box>

                                    </Paper>
                                ))}
                            </Stack>
                        )}
                    </>
                )}

            </Box>

            {/* confirmation dialog */}
            <Dialog open={confirmDialog.open} onClose={closeConfirmDialog} maxWidth="sm" fullWidth>
                <DialogTitle>
                    {confirmDialog.type === "event" ? (
                        confirmDialog.action === "approve" ? "Approve Event?" : "Reject Event?"
                    ) : (
                        confirmDialog.action === "approve" ? "Approve Verification?" : "Reject Verification?"
                    )}
                </DialogTitle>
                <DialogContent>
                    <Typography sx={{ mb: 2 }}>
                        {confirmDialog.type === "event" ? (
                            confirmDialog.action === "approve"
                                ? `Are you sure you want to approve "${confirmDialog.itemName}"? This will make it visible to all students on the platform.`
                                : `Are you sure you want to reject "${confirmDialog.itemName}"? This event will be removed from the queue.`
                        ) : (
                            confirmDialog.action === "approve"
                                ? `Are you sure you want to approve "${confirmDialog.itemName}" for organizer status? They will be able to submit events.`
                                : `Are you sure you want to reject "${confirmDialog.itemName}"'s verification request?`
                        )}
                    </Typography>

                    {/* rejection reason text field for verifications */}
                    {confirmDialog.type === "verification" && confirmDialog.action === "reject" && (
                        <TextField
                            fullWidth
                            label="Rejection Reason (optional)"
                            placeholder="Explain why you're rejecting this verification request..."
                            multiline
                            rows={3}
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            variant="outlined"
                            sx={{ mt: 2 }}
                        />
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeConfirmDialog} color="inherit">
                        Cancel
                    </Button>
                    <Button
                        onClick={handleDialogAction}
                        variant="contained"
                        color={confirmDialog.action === "approve" ? "success" : "error"}
                    >
                        {confirmDialog.action === "approve" ? "Approve" : "Reject"}
                    </Button>
                </DialogActions>
            </Dialog>

        </Box>
    );
}

export default PendingEventsModeration;
