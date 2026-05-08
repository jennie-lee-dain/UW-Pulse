// import necessary modules
import React, { useEffect, useState } from "react";
import { Typography, Box, Paper, Chip, Stack, Divider, Button } from "@mui/material";

// icons for visual context in the ui
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PersonIcon from "@mui/icons-material/Person";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";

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
    // set hours and minutes on a throwaway Date object so we can use toLocaleTimeString
    date.setHours(+h, +m);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

// reported events page which is only visible to admin users
// lets admins review reports, approve events (keeping them on the platform), or delete them permanently
function ReportedEvents() {
    // list of reported events fetched from the api
    const [reportedEvents, setReportedEvents] = useState([]);

    // tracks which action (approve or delete) is currently running on which event row
    // used to disable buttons and show loading text while a request is in flight
    // format: "approve-{eventId}" or "delete-{eventId}", or null when idle
    const [activeAction, setActiveAction] = useState(null);

    // fetch all unresolved reported events from the api when the component mounts
    useEffect(() => {
        const fetchReportedEvents = async () => {
            try {
                // the backend only returns events whose report rows haven't been approved yet
                const response = await fetch("/api/reports");
                const data = await response.json();
                // guard against a non-array response (e.g. an error object from the server)
                setReportedEvents(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error("Error fetching reported events:", error);
                setReportedEvents([]);
            }
        };
        fetchReportedEvents();
    }, []);

    // approve a report which marks all report rows for this event as approved in the db
    // the event stays live on the platform and the report disappears from this admin view
    const handleApproveReport = async (eventId) => {
        try {
            // lock this event row so both buttons are disabled while the request runs
            setActiveAction(`approve-${eventId}`);

            // POST to the approval route — backend adds an [APPROVED] prefix to report descriptions
            // which causes the GET /api/reports query to exclude them from future results
            const response = await fetch(`/api/reports/${eventId}/approve`, { method: "POST" });

            if (!response.ok) {
                throw new Error("Failed to approve report");
            }

            // remove the approved event from local state so the ui updates without a full refetch
            setReportedEvents((prev) => prev.filter((item) => item.event_id !== eventId));
        } catch (error) {
            console.error("Error approving report:", error);
            window.alert("Could not approve this report. Please try again.");
        } finally {
            // always clear the busy state whether the request succeeded or failed
            setActiveAction(null);
        }
    };

    // delete an event permanently which asks for browser confirm first
    // permanently removes the event and all related rows (reports, bookmarks, tags) from the db
    const handleDeleteEvent = async (eventId, eventTitle) => {
        // requires explicit admin confirmation before a destructive delete
        const confirmed = window.confirm(`Delete "${eventTitle || "this event"}" permanently? This cannot be undone.`);
        if (!confirmed) {
            // admin clicked cancel, do nothing
            return;
        }

        try {
            // lock this event row to prevent a second click while delete is in flight
            setActiveAction(`delete-${eventId}`);

            // the backend cascades and removes activity rows, folder links, and event tags
            // before deleting the event itself to avoid foreign key errors
            const response = await fetch(`/api/events/${eventId}`, { method: "DELETE" });

            if (!response.ok) {
                throw new Error("Failed to delete event");
            }

            // remove the deleted event from local state so it disappears from the list immediately
            setReportedEvents((prev) => prev.filter((item) => item.event_id !== eventId));
        } catch (error) {
            console.error("Error deleting event:", error);
            window.alert("Could not delete this event. Please try again.");
        } finally {
            setActiveAction(null);
        }
    };

    return (
        <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

            {/* page header with title and live count of unresolved reports */}
            <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
                <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
                    Reported Events
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {reportedEvents.length} reported event{reportedEvents.length !== 1 ? "s" : ""}
                </Typography>
            </Box>

            <Box sx={{ px: { xs: 3, lg: 6 }, py: 3 }}>

                {/* empty state is shown when there are no unresolved reports */}
                {reportedEvents.length === 0 ? (
                    <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
                        <Typography variant="h6" color="text.secondary" fontWeight={500}>No reported events</Typography>
                        <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>
                            Events reported by students will appear here.
                        </Typography>
                    </Paper>
                ) : (
                    // main list of report cards, sorted by report count descending (highest priority first)
                    <Stack spacing={2}>
                        {reportedEvents.map((eventItem) => (
                            <Paper key={eventItem.event_id} elevation={0} sx={{ p: 2.5, borderRadius: 3, border: "1px solid #e8e0dc" }}>

                                {/* top row: event title, organizer, and report count chip */}
                                <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontSize: "1rem", fontWeight: 700, lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                                            {eventItem.title}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            Organizer: {eventItem.organizer_name || "Unknown"}
                                        </Typography>
                                    </Box>
                                    {/* orange chip showing how many times this event has been reported */}
                                    <Chip
                                        icon={<ReportProblemOutlinedIcon />}
                                        label={`${eventItem.report_count || 0} report${eventItem.report_count === 1 ? "" : "s"}`}
                                        color="warning"
                                        size="small"
                                    />
                                </Box>

                                {/* event data: date, time, and location */}
                                <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                        <CalendarTodayIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                                            {formatDate(eventItem.event_date)}
                                        </Typography>
                                    </Box>
                                    {/* time row which only renders if the event has a start time */}
                                    {eventItem.event_time && (
                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                            <AccessTimeIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.75rem" }}>
                                                {formatTime(eventItem.event_time)}{eventItem.end_time ? ` – ${formatTime(eventItem.end_time)}` : ""}
                                            </Typography>
                                        </Box>
                                    )}
                                    {/* location row which only renders if a location is provided */}
                                    {eventItem.location && (
                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                            <LocationOnIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                                                {eventItem.location}
                                            </Typography>
                                        </Box>
                                    )}
                                </Stack>

                                <Divider sx={{ my: 1.5 }} />

                                {/* footer row: reporter emails on the left, action buttons on the right */}
                                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
                                    {/* list of emails that submitted a report for this event */}
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                                        <PersonIcon sx={{ fontSize: 12, color: "text.disabled" }} />
                                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                                            Reported by: {eventItem.reporter_emails || "Unknown"}
                                        </Typography>
                                    </Box>

                                    {/* admin moderation action buttons */}
                                    <Stack direction="row" spacing={1}>
                                        {/* approve: keeps the event live and removes it from this admin view */}
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() => handleApproveReport(eventItem.event_id)}
                                            // disable both buttons while any action is running on this row
                                            disabled={activeAction === `approve-${eventItem.event_id}` || activeAction === `delete-${eventItem.event_id}`}
                                        >
                                            {/* show loading text while the approve request is in flight */}
                                            {activeAction === `approve-${eventItem.event_id}` ? "Approving..." : "Approve"}
                                        </Button>

                                        {/* delete: permanently removes the event after browser confirmation */}
                                        <Button
                                            size="small"
                                            color="error"
                                            variant="contained"
                                            onClick={() => handleDeleteEvent(eventItem.event_id, eventItem.title)}
                                            // disable both buttons while any action is running on this row
                                            disabled={activeAction === `delete-${eventItem.event_id}` || activeAction === `approve-${eventItem.event_id}`}
                                        >
                                            {/* show loading text while the delete request is in flight */}
                                            {activeAction === `delete-${eventItem.event_id}` ? "Deleting..." : "Delete"}
                                        </Button>
                                    </Stack>
                                </Box>
                            </Paper>
                        ))}
                    </Stack>
                )}
            </Box>
        </Box>
    );
}

export default ReportedEvents;