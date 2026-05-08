import React, { useContext, useEffect, useState } from "react";
import { FirebaseContext } from "../Firebase";
import { Typography, Box, Button, Paper, Stack, Divider, Chip, Grid, CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem } from "@mui/material";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PersonIcon from "@mui/icons-material/Person";
import GroupsIcon from "@mui/icons-material/Groups";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";

// converts a raw ISO date string into a readable format like "Mar 10, 2026"
// returns "Date TBD" if no date is provided
const formatDate = (raw) => {
    if (!raw) return "Date TBD";
    const d = new Date(raw);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

// converts a raw time string like "17:30:00" into a readable format like "5:30 PM"
// returns null if no time is provided so callers can conditionally render it
const formatTime = (time) => {
    if (!time) return null;
    const [h, m] = time.split(":");
    const date = new Date();
    date.setHours(+h, +m);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

function MyEvents() {
    const firebase = useContext(FirebaseContext);
    const currentUser = firebase?.auth?.currentUser;

    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);

    const [deleteDialog, setDeleteDialog] = useState({ open: false, event: null });

    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [eventDate, setEventDate] = useState("");
    const [eventTime, setEventTime] = useState("");
    const [endDate, setEndDate] = useState("");
    const [endTime, setEndTime] = useState("");
    const [locationValue, setLocationValue] = useState("");
    const [university, setUniversity] = useState("");
    const [region, setRegion] = useState("");
    const [capacity, setCapacity] = useState("");
    const [selectedTags, setSelectedTags] = useState([]);

    useEffect(() => {
        const fetchMyEvents = async () => {
            if (!currentUser?.email) {
                setEvents([]);
                setLoading(false);
                return;
            }

            try {
                const response = await fetch(`/api/my-events/${encodeURIComponent(currentUser.email)}`);
                const data = await response.json();
                setEvents(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error("Error fetching my events:", error);
                setEvents([]);
            } finally {
                setLoading(false);
            }
        };

        fetchMyEvents();
    }, [currentUser]);

    const sortedEvents = [...events].sort((a, b) => {
        const dateA = a.event_date ? new Date(a.event_date) : null;
        const dateB = b.event_date ? new Date(b.event_date) : null;
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateA - dateB;
    });

    const openEditDialog = (event) => {
        setEditingEvent(event);
        setTitle(event.title || "");
        setDescription(event.description || "");
        setEventDate(String(event.event_date || "").split("T")[0]);
        setEventTime(event.event_time || "");
        setEndDate(event.end_date ? String(event.end_date).split("T")[0] : "");
        setEndTime(event.end_time || "");
        setLocationValue(event.location || "");
        setUniversity(event.university || "");
        setRegion(event.region || "");
        setCapacity(event.capacity ?? "");
        setSelectedTags(event.tag_ids ? String(event.tag_ids).split(",").map((id) => Number(id)) : []);
        setEditDialogOpen(true);
    };

    const closeEditDialog = () => {
        setEditDialogOpen(false);
        setEditingEvent(null);
    };

    const handleSaveEdit = async () => {
        if (!editingEvent || !currentUser?.email) return;

        if (!title.trim() || !description.trim() || !eventDate || !eventTime || !locationValue.trim() || !university || !region) {
            window.alert("Please fill in all required fields.");
            return;
        }

        if (capacity !== "" && Number(capacity) < 0) {
            window.alert("Capacity cannot be negative.");
            return;
        }

        if ((endDate && !endTime) || (!endDate && endTime)) {
            window.alert("Please provide both end date and end time.");
            return;
        }

        if (endDate && endTime) {
            const start = new Date(`${eventDate}T${eventTime}`);
            const end = new Date(`${endDate}T${endTime}`);

            if (end <= start) {
                window.alert("End date/time must be after start date/time.");
                return;
            }
        }

        const route =
            editingEvent.status === "pending"
                ? `/api/my-events/pending/${editingEvent.id}`
                : `/api/my-events/approved/${editingEvent.id}`;

        try {
            const response = await fetch(route, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    title,
                    description,
                    event_date: eventDate,
                    event_time: eventTime,
                    end_date: endDate || null,
                    end_time: endTime || null,
                    location: locationValue,
                    university,
                    region,
                    capacity: capacity === "" ? null : Number(capacity),
                    tag_ids: selectedTags
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to update event");
            }

            setLoading(true);

            try {
                const refResponse = await fetch(`/api/my-events/${encodeURIComponent(currentUser.email)}`);
                const refData = await refResponse.json();
                setEvents(Array.isArray(refData) ? refData : []);
            } catch (error) {
                console.error("Error refreshing events:", error);
                setEvents([]);
            } finally {
                setLoading(false);
            }

            closeEditDialog();
            window.alert(
                editingEvent.status === "approved"
                    ? "Event updated and sent back for approval."
                    : "Event updated successfully."
            );
        } catch (error) {
            console.error("Save edit error:", error);
            window.alert(error.message || "Could not save changes.");
        }
    };

    const openDeleteDialog = (event) => {
        setDeleteDialog({ open: true, event });
    };

    const closeDeleteDialog = () => {
        setDeleteDialog({ open: false, event: null });
    };

    const handleDeleteEvent = async () => {
        const event = deleteDialog.event;
        if (!event || !currentUser?.email) return;

        try {
            const route =
                event.status === "pending"
                    ? `/api/my-events/pending/${event.id}`
                    : `/api/my-events/approved/${event.id}`;

            const response = await fetch(route, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: currentUser.email })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to delete event");
            }

            setEvents((prev) => prev.filter((item) => !(item.id === event.id && item.status === event.status)));
            closeDeleteDialog();
            window.alert("Event deleted successfully.");
        } catch (error) {
            console.error("Delete event error:", error);
            window.alert(error.message || "Could not delete this event.");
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
            <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
                <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
                    My Events
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    View all events you have submitted, including those still pending approval.
                </Typography>
            </Box>

            <Box sx={{ px: { xs: 3, lg: 6 }, py: 3 }}>
                {events.length === 0 ? (
                    <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
                        <Typography variant="h6" color="text.secondary" fontWeight={500}>
                            No events yet
                        </Typography>
                        <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>
                            You have not submitted any events yet. Create your first event to get started.
                        </Typography>
                    </Paper>
                ) : (
                    <Grid container spacing={2}>
                        {sortedEvents.map((event) => (
                            <Grid item xs={12} md={6} lg={4} key={`${event.status}-${event.id}`}>
                                <Paper
                                    elevation={0}
                                    sx={{
                                        border: "1px solid #e8e0dc",
                                        borderRadius: 3,
                                        p: 2.25,
                                        height: "100%",
                                        display: "flex",
                                        flexDirection: "column",
                                    }}
                                >
                                    <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap", mb: 2 }}>
                                        <Box sx={{ minWidth: 0, flex: 1 }}>
                                            <Typography sx={{ fontSize: "1rem", fontWeight: 700, lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                                                {event.title}
                                            </Typography>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.5 }}>
                                                <PersonIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                                                <Typography variant="caption" color="text.secondary">
                                                    By {event.organizer_name || "You"}
                                                </Typography>
                                            </Box>
                                        </Box>

                                        <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                            {event.university && (
                                                <Chip
                                                    label={event.university}
                                                    size="small"
                                                    sx={{
                                                        fontSize: "0.65rem",
                                                        fontWeight: 700,
                                                        backgroundColor: "#fdf0ee",
                                                        color: "text.primary",
                                                        flexShrink: 0,
                                                    }}
                                                />
                                            )}

                                            <Chip
                                                size="small"
                                                icon={event.status === "pending" ? <HourglassTopIcon /> : <CheckCircleOutlineIcon />}
                                                label={event.status === "pending" ? "Pending Approval" : "Approved"}
                                                sx={{
                                                    fontSize: "0.65rem",
                                                    fontWeight: 700,
                                                    backgroundColor: event.status === "pending" ? "#fff4e5" : "#eef8f2",
                                                    color: "text.primary",
                                                }}
                                            />
                                        </Box>
                                    </Box>

                                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.5 }}>
                                        {event.description}
                                    </Typography>

                                    <Divider sx={{ my: 2 }} />

                                    <Stack spacing={1} sx={{ mb: 2 }}>
                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                            <CalendarTodayIcon sx={{ fontSize: 14, color: "primary.main" }} />
                                            <Typography variant="caption" color="text.secondary">
                                                {formatDate(event.event_date)}
                                                {event.end_date && event.end_date !== event.event_date ? ` – ${formatDate(event.end_date)}` : ""}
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

                                        {event.capacity !== null && event.capacity !== undefined && (
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                <GroupsIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                                                <Typography variant="caption" color="text.secondary">
                                                    Capacity: {event.capacity}
                                                </Typography>
                                            </Box>
                                        )}
                                    </Stack>

                                    {event.tags && (
                                        <Box sx={{ mb: 1, display: "flex", gap: 0.5, flexWrap: "wrap" }}>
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

                                    <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: "auto", pt: 2 }}>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() => openEditDialog(event)}
                                        >
                                            Edit
                                        </Button>

                                        <Button
                                            size="small"
                                            color="error"
                                            variant="contained"
                                            onClick={() => openDeleteDialog(event)}
                                        >
                                            Delete Event
                                        </Button>
                                    </Box>
                                </Paper>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Box>

            <Dialog open={deleteDialog.open} onClose={closeDeleteDialog}>
                <DialogTitle>Delete Event</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete "{deleteDialog.event?.title}"?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeDeleteDialog}>Cancel</Button>
                    <Button color="error" variant="contained" onClick={handleDeleteEvent}>
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={editDialogOpen} onClose={closeEditDialog} maxWidth="sm" fullWidth>
                <DialogTitle>Edit Event</DialogTitle>
                <DialogContent sx={{ display: "grid", gap: 2, mt: 1 }}>
                    <TextField
                        label="Title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        fullWidth
                    />

                    <TextField
                        label="Description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        multiline
                        minRows={3}
                        fullWidth
                    />

                    <TextField
                        label="Event Date"
                        type="date"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                    />

                    <TextField
                        label="Start Time"
                        type="time"
                        value={eventTime}
                        onChange={(e) => setEventTime(e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                    />

                    <TextField
                        label="End Date"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                    />

                    <TextField
                        label="End Time"
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                    />

                    <TextField
                        label="Location"
                        value={locationValue}
                        onChange={(e) => setLocationValue(e.target.value)}
                        fullWidth
                    />

                    <TextField
                        select
                        label="University"
                        value={university}
                        onChange={(e) => setUniversity(e.target.value)}
                        fullWidth
                    >
                        <MenuItem value="UW">UW</MenuItem>
                        <MenuItem value="Laurier">Laurier</MenuItem>
                        <MenuItem value="Conestoga">Conestoga</MenuItem>
                        <MenuItem value="External">External</MenuItem>
                    </TextField>

                    <TextField
                        select
                        label="Region"
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                        fullWidth
                    >
                        <MenuItem value="Waterloo">Waterloo</MenuItem>
                        <MenuItem value="Kitchener">Kitchener</MenuItem>
                        <MenuItem value="Cambridge">Cambridge</MenuItem>
                    </TextField>

                    <TextField
                        label="Capacity"
                        type="number"
                        value={capacity}
                        onChange={(e) => setCapacity(e.target.value)}
                        fullWidth
                    />
                </DialogContent>

                <DialogActions>
                    <Button onClick={closeEditDialog}>Cancel</Button>
                    <Button variant="contained" onClick={handleSaveEdit}>
                        Save Changes
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}

export default MyEvents;