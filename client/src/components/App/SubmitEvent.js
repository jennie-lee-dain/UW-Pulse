import React, { useContext, useEffect, useState } from "react";
import {
    Box,
    Typography,
    Paper,
    TextField,
    Button,
    MenuItem,
    FormControl,
    InputLabel,
    Select,
    OutlinedInput,
    Chip
} from "@mui/material";
import { FirebaseContext } from "../Firebase";

function SubmitEvent() {
    const firebase = useContext(FirebaseContext);
    const currentUser = firebase?.auth?.currentUser;

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [eventDate, setEventDate] = useState("");
    const [eventTime, setEventTime] = useState("");
    const [endDate, setEndDate] = useState("");
    const [endTime, setEndTime] = useState("");
    const [location, setLocation] = useState("");
    const [university, setUniversity] = useState("");
    const [region, setRegion] = useState("");
    const [capacity, setCapacity] = useState("");
    const [selectedTags, setSelectedTags] = useState([]);
    const [tagOptions, setTagOptions] = useState([]);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const loadTags = async () => {
            try {
                const response = await fetch("/api/tags");
                const data = await response.json();
                setTagOptions(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error("Error loading tags:", error);
                setTagOptions([]);
            }
        };

        loadTags();
    }, []);

    const resetForm = () => {
        setTitle("");
        setDescription("");
        setEventDate("");
        setEventTime("");
        setEndDate("");
        setEndTime("");
        setLocation("");
        setUniversity("");
        setRegion("");
        setCapacity("");
        setSelectedTags([]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!title.trim() || !description.trim() || !eventDate || !eventTime || !location.trim() || !university || !region) {
            window.alert("Please fill in all required fields.");
            return;
        }

        if (!currentUser?.email) {
            window.alert("No organizer account found.");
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

        try {
            setSubmitting(true);

            const response = await fetch("/api/pending-events", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    title: title.trim(),
                    description: description.trim(),
                    event_date: eventDate,
                    event_time: eventTime,
                    end_date: endDate || null,
                    end_time: endTime || null,
                    location: location.trim(),
                    university,
                    region,
                    capacity: capacity === "" ? null : Number(capacity),
                    tag_ids: selectedTags
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to submit event");
            }

            window.alert("Event submitted successfully. It will not be visible until approved.");
            resetForm();
        } catch (error) {
            console.error("Submit event error:", error);
            window.alert(error.message || "Could not submit event.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>
            <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
                <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
                    Submit Event
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Submit an event for admin review before it appears to students.
                </Typography>
            </Box>

            <Box sx={{ px: { xs: 3, lg: 6 }, py: 4 }}>
                <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #e8e0dc", maxWidth: 850 }}>
                    <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2 }}>
                        <TextField
                            label="Title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                            fullWidth
                        />

                        <TextField
                            label="Description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            required
                            multiline
                            minRows={4}
                            fullWidth
                        />

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
                            <TextField
                                label="Event Date"
                                type="date"
                                value={eventDate}
                                onChange={(e) => setEventDate(e.target.value)}
                                InputLabelProps={{ shrink: true }}
                                required
                                fullWidth
                            />
                            <TextField
                                label="Start Time"
                                type="time"
                                value={eventTime}
                                onChange={(e) => setEventTime(e.target.value)}
                                InputLabelProps={{ shrink: true }}
                                required
                                fullWidth
                            />
                        </Box>

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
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
                        </Box>

                        <TextField
                            label="Location"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            required
                            fullWidth
                        />

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" }, gap: 2 }}>
                            <TextField
                                select
                                label="University"
                                value={university}
                                onChange={(e) => setUniversity(e.target.value)}
                                required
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
                                required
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
                        </Box>

                        <FormControl fullWidth>
                            <InputLabel>Tags</InputLabel>
                            <Select
                                multiple
                                value={selectedTags}
                                onChange={(e) => setSelectedTags(e.target.value)}
                                input={<OutlinedInput label="Tags" />}
                                renderValue={(selected) => (
                                    <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                                        {selected.map((tagId) => {
                                            const tag = tagOptions.find((option) => option.tag_id === tagId);
                                            return <Chip key={tagId} label={tag?.tag_name || tagId} size="small" />;
                                        })}
                                    </Box>
                                )}
                            >
                                {tagOptions.map((tag) => (
                                    <MenuItem key={tag.tag_id} value={tag.tag_id}>
                                        {tag.tag_name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 1 }}>
                            <Button type="submit" variant="contained" disabled={submitting}>
                                {submitting ? "Submitting..." : "Submit Event"}
                            </Button>
                        </Box>
                    </Box>
                </Paper>
            </Box>
        </Box>
    );
}

export default SubmitEvent;