// import necessary modules
import React, { useEffect, useState, useContext } from "react";
import { FirebaseContext } from "../Firebase";
import {Typography, Button, Box, TextField, Select, MenuItem, Paper, Stack, Divider, Chip, FormGroup, FormControlLabel, Checkbox, InputAdornment, IconButton, Tooltip, Grid, Dialog, DialogTitle, DialogContent, DialogActions} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PersonIcon from "@mui/icons-material/Person";
import GroupsIcon from "@mui/icons-material/Groups";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import ShareIcon from "@mui/icons-material/Share";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import { useNavigate, useLocation } from "react-router-dom";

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
    // split into hours and minutes, ignoring seconds
    const [h, m] = time.split(":");
    const date = new Date();
    // set the hours and minutes on a throwaway Date object so we can use toLocaleTimeString
    date.setHours(+h, +m);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

// small uppercase section label used above each group in the sidebar filter panel
const SectionLabel = ({ children }) => (
    <Typography variant="caption" sx={{
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.08em",
        color: "text.secondary",
        fontSize: "0.68rem",
        display: "block",
        mb: 1,
    }}>
        {children}
    </Typography>
);

// returns a style object for sidebar filter toggle buttons
// active buttons get bold text to indicate they are selected
const filterBtn = (active) => ({
    borderRadius: "8px",
    textTransform: "none",
    fontWeight: active ? 700 : 400,
    fontSize: "0.82rem",
    px: 1.5,
    py: 0.4,
    minWidth: "unset",
});

// event feed component — main events browsing page with search, filters, and a card grid
function EventFeed() {
    // get the firebase instance and the currently logged-in user from context
    const firebase = useContext(FirebaseContext);
    const currentUser = firebase?.auth?.currentUser;

    // state variables
    const [events, setEvents] = useState([]);
    // currently active university filters
    const [selectedUniversities, setSelectedUniversities] = useState([]);
    // organizers the user is following
    const [followedOrganizers, setFollowedOrganizers] = useState([]);
    // event ids the user has registered for
    const [registeredEvents, setRegisteredEvents] = useState([]);
    // event ids the user has reported
    const [reportedEvents, setReportedEvents] = useState([]);
    // "asc" = earliest first, "desc" = latest first
    const [sortOrder, setSortOrder] = useState("asc");
    // current value of the search input
    const [searchKeyword, setSearchKeyword] = useState("");
     // currently selected region filter
    const [region, setRegion] = useState("All");
    // interest checkboxes
    const [preferences, setPreferences] = useState([]);
    // "all", "today", or "week"
    const [dateFilter, setDateFilter] = useState("all");
    // currently selected category tag
    const [selectedTag, setSelectedTag] = useState("All");
    // report dialog state — controls visibility, target event id, and typed reason text
    const [reportDialogOpen, setReportDialogOpen] = useState(false);
    const [reportTargetEventId, setReportTargetEventId] = useState(null);
    const [reportDescription, setReportDescription] = useState("");
    const [interestOptions, setInterestOptions] = useState([]);
    
    const navigate = useNavigate();

    // used to read state passed from the calendar page
    const location = useLocation();

    const tagIds = (rawTagIds) => {
        if (!rawTagIds) return [];
        if (Array.isArray(rawTagIds)) {
            return rawTagIds
                .map((id) => Number(id))
                .filter((id) => !Number.isNaN(id));
        }
        return String(rawTagIds)
            .split(",")
            .map((id) => Number(id.trim()))
            .filter((id) => !Number.isNaN(id));
    };

    useEffect(() => {
        const loadUserData = async () => {
            if (!currentUser?.email) return;

            try {
                const response = await fetch(`/api/registered/${encodeURIComponent(currentUser.email)}`);
                const data = await response.json();

                if (response.ok) {
                    setRegisteredEvents(Array.isArray(data) ? data : []);
                } else {
                    console.error(data.error || "Failed to load registered events");
                    setRegisteredEvents([]);
                }
            } catch (error) {
                console.error("Error loading registered events:", error);
                setRegisteredEvents([]);
            }

            try {
                const preferencesResponse = await fetch(`/api/preferences/${encodeURIComponent(currentUser.email)}`);
                const preferencesData = await preferencesResponse.json();

                if (preferencesResponse.ok) {
                    setPreferences(Array.isArray(preferencesData) ? preferencesData.map((pref) => pref.tag_id) : []);
                } else {
                    console.error(preferencesData.error || "Failed to load preferences");
                    setPreferences([]);
                }
            } catch (error) {
                console.error("Error loading preferences:", error);
                setPreferences([]);
            }
        };
        loadUserData();
    }, [currentUser]);

    useEffect(() => {
        const loadTags = async () => {
            try {
                const response = await fetch("/api/tags");
                const data = await response.json();

                if (response.ok) {
                    setInterestOptions(Array.isArray(data) ? data : []);
                } else {
                    console.error(data.error || "Failed to load tags");
                    setInterestOptions([]);
                }
            } catch (error) {
                console.error("Error loading tags:", error);
                setInterestOptions([]);
            }
        };

        loadTags();
    }, []);

    // fetch existing reports and mark events reported by the current user
    useEffect(() => {
        const fetchReportedEvents = async () => {
            if (!currentUser) return;
            try {
                const response = await fetch("/api/reports");
                const data = await response.json();
                if (!response.ok || !Array.isArray(data)) {
                    setReportedEvents([]);
                    return;
                }
                const myReportedEventIds = data
                    .filter(item => String(item.reporter_emails || "").split(",").map(s => s.trim()).includes(currentUser.email))
                    .map(item => item.event_id);
                setReportedEvents(myReportedEventIds);
            } catch (error) {
                console.error("Error fetching reported events:", error);
                setReportedEvents([]);
            }
        };
        fetchReportedEvents();
    }, [currentUser]);

    // fetch all events from the api with no filters applied
    const fetchAllEvents = () => {
        fetch("/api/events")
            .then(res => res.json())
            // guard against non-array responses (e.g. error objects from the server)
            .then(data => setEvents(Array.isArray(data) ? data : []))
            .catch(err => console.error(err));
    };

    // fetch events filtered by keyword, selected universities, and region
    // accepts optional overrides so callers can pass updated values before state has re-rendered
    const fetchFilteredEvents = (
        universitiesToUse = selectedUniversities,
        regionToUse = region) => {fetch("/api/events/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ keyword: searchKeyword, universities: universitiesToUse, region: regionToUse })
        })
        .then(res => res.json())
        .then(data => setEvents(Array.isArray(data) ? data : []))
        .catch(err => console.error(err));
    };

    // toggle a university in or out of the selectedUniversities list
    // then immediately re-fetch with the updated list so the results update instantly
    const handleUniversityClick = (university) => {
        let updatedList;
        if (selectedUniversities.includes(university)) {
            // if already selected, remove it
            updatedList = selectedUniversities.filter(u => u !== university);
        } else {
            // otherwise add it to the list
            updatedList = [...selectedUniversities, university];
        }
        setSelectedUniversities(updatedList);
        fetchFilteredEvents(updatedList);
    };

    // toggle a preference in or out of the preferences list
    const handlePreferenceChange = async (tagId) => {
        if (!currentUser?.email) return;

        const updatedPrefs = preferences.includes(tagId)
            ? preferences.filter((id) => id !== tagId)
            : [...preferences, tagId];

        setPreferences(updatedPrefs);

        try {
            const response = await fetch("/api/preferences", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    tag_ids: updatedPrefs
                })
            });

            const data = await response.json();

            if (!response.ok) {
                console.error(data.error || "Failed to save preferences");
            }
        } catch (error) {
            console.error("Error saving preferences:", error);
        }
    };

    // post a bookmark for the given event to the api
    // shows an alert with the server response message (e.g. "Bookmark saved" or "already exists")
    const handleBookmark = async (eventId) => {
        // redirect to login if not authenticated
        if (!currentUser) { navigate("/"); return; }
        try {
            const response = await fetch("/api/bookmarks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: currentUser.email, event_id: eventId })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Failed to save bookmark");
            alert(data.message);
            // refresh the event list so bookmark counts update
            fetchFilteredEvents();
        } catch (error) {
            console.error("Bookmark error:", error);
            alert("Could not save bookmark.");
        }
    };

    // open the user's default email client with a pre-filled subject and body about the event
    const handleShare = (eventItem) => {
        const subject = encodeURIComponent(`Check out this event: ${eventItem.title}`);
        const body = encodeURIComponent(
            `Hey! I found this event and thought you might want to attend with me.\n\n` +
            `Event: ${eventItem.title}\n` +
            `Date: ${eventItem.event_date}\n` +
            `Time: ${eventItem.event_time || "Not listed"}\n` +
            `Location: ${eventItem.location || "Not listed"}\n\n` +
            `View events here: ${window.location.origin}/events`
        );
        // using mailto: opens whatever email client the user has set as default
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
    };

    // register the user for an event
    const handleRegister = async (eventId) => {
        if (!currentUser?.email) {
            navigate("/");
            return;
        }

        try {
            const response = await fetch("/api/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    event_id: eventId
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to register event");
            }

            if (!registeredEvents.includes(eventId)) {
                setRegisteredEvents((prev) => [...prev, eventId]);
            }

            alert(data.message || "Event registered successfully.");
        } catch (error) {
            console.error("Register error:", error);
            alert("Could not register for this event.");
        }
    };

    const handleUnregister = async (eventId) => {
        if (!currentUser?.email) {
            navigate("/");
            return;
        }

        try {
            const response = await fetch("/api/register", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    event_id: eventId
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to unregister event");
            }

            setRegisteredEvents((prev) => prev.filter((id) => id !== eventId));
        } catch (error) {
            console.error("Unregister error:", error);
            alert("Could not unregister from this event.");
        }
    };

    // report an event as inappropriate
    const handleReport = async (eventId) => {
        if (!currentUser) { navigate("/"); return; }
        // open the custom in-app modal (instead of browser prompt) and reset any prior input
        setReportTargetEventId(eventId);
        setReportDescription("");
        setReportDialogOpen(true);
    };

    // submits the report reason to the backend and marks the event as reported in local state
    const submitReport = async () => {
        if (!currentUser || !reportTargetEventId) return;
        const trimmedDescription = reportDescription.trim();
        // prevent empty reports from being submitted
        if (!trimmedDescription) {
            alert("Please Enter A Description To Submit A Report.");
            return;
        }
        try {
            const response = await fetch("/api/reports", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    event_id: reportTargetEventId,
                    report_description: trimmedDescription
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Failed to report event");
            // if not already reported locally, add this event id so the button flips to "Unreport"
            const alreadyReported = reportedEvents.includes(reportTargetEventId);
            if (!alreadyReported) {
                const updatedReported = [...reportedEvents, reportTargetEventId];
                setReportedEvents(updatedReported);
            }
            // close and reset state after a successful submit
            setReportDialogOpen(false);
            setReportTargetEventId(null);
            setReportDescription("");
            alert(data.message || "Event reported");
        } catch (error) {
            console.error("Report error:", error);
            alert("Could not report this event.");
        }
    };

    // removes the user's report for this event and updates local reported state
    const handleUnreport = async (eventId) => {
        if (!currentUser) { navigate("/"); return; }
        try {
            const response = await fetch("/api/reports", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: currentUser.email, event_id: eventId })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Failed to unreport event");
            setReportedEvents(prev => prev.filter(id => id !== eventId));
            alert(data.message || "Event unreported");
        } catch (error) {
            console.error("Unreport error:", error);
            alert("Could not unreport this event.");
        }
    };

    // post a follow relationship between the current user and the given organizer
    // optimistically updates the local followedOrganizers list so the button flips immediately
    const handleFollowOrganizer = async (organizerId) => {
        if (!currentUser) { navigate("/"); return; }
        try {
            const response = await fetch("/api/followed-organizers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: currentUser.email, organizer_id: organizerId })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Failed to follow organizer");
            // add the organizer to the local list so the button shows "Unfollow" right away
            setFollowedOrganizers(prev => [...prev, { organizer_id: organizerId }]);
        } catch (error) {
            console.error("Follow organizer error:", error);
        }
    };

    // delete the follow relationship for the given organizer
    // optimistically removes them from the local followedOrganizers list
    const handleUnfollowOrganizer = async (organizerId) => {
        if (!currentUser) { navigate("/"); return; }
        try {
            const response = await fetch("/api/followed-organizers", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: currentUser.email, organizer_id: organizerId })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Failed to unfollow organizer");
            // remove the organizer from local state so the button flips back to "Follow"
            setFollowedOrganizers(prev => prev.filter(o => o.organizer_id !== organizerId));
        } catch (error) {
            console.error("Unfollow organizer error:", error);
        }
    };

    // trigger a filtered fetch using whatever is currently in the search input and filter state
    const handleSearch = () => { fetchFilteredEvents(); };

    // reset all filter state back to defaults and reload the full unfiltered event list
    const handleClear = () => {
        setSearchKeyword("");
        setSelectedUniversities([]);
        setRegion("All");
        setDateFilter("all");
        setSelectedTag("All");
        fetchAllEvents();
    };

    const handleClearPreferences = async () => {
        if (!currentUser?.email) return;

        try {
            const response = await fetch("/api/preferences", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: currentUser.email,
                    tag_ids: []
                })
            });

            const data = await response.json();

            if (!response.ok) {
                console.error(data.error || "Failed to clear preferences");
                return;
            }

            setPreferences([]);
        } catch (error) {
            console.error("Error clearing preferences:", error);
        }
    };

    // fetch all events once when the component first mounts
    useEffect(() => { fetchAllEvents(); }, []);

    // if navigated here from the calendar page with a searchQuery in location state,
    // pre-fill the search bar and immediately run a search for that event title
    // depends on location so it re-runs every time a new calendar event is clicked
    useEffect(() => {
        if (location.state?.searchQuery) {
            const query = location.state.searchQuery;
            // set the search input value so the user can see what was searched
            setSearchKeyword(query);
            fetch("/api/events/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                // search with no university or region filter so the event is always found
                body: JSON.stringify({ keyword: query, universities: [], region: "All" })
            })
            .then(res => res.json())
            .then(data => setEvents(Array.isArray(data) ? data : []))
            .catch(err => console.error(err));
        }
    }, [location]);

    // fetch the full list of organizers the current user is following
    // runs whenever the current user changes (e.g. on login)
    useEffect(() => {
        const fetchFollowedOrganizers = async () => {
            if (!currentUser) return;
            try {
                const response = await fetch(`/api/followed-organizers/${encodeURIComponent(currentUser.email)}`);
                const data = await response.json();
                if (response.ok) setFollowedOrganizers(data);
                else setFollowedOrganizers([]);
            } catch (error) {
                console.error("Error fetching followed organizers:", error);
                setFollowedOrganizers([]);
            }
        };
        fetchFollowedOrganizers();
    }, [currentUser]);

    // sort a copy of the events array by event_date
    // null dates are pushed to the end regardless of sort direction
    const sortedEvents = [...events].sort((a, b) => {
        const dateA = a.event_date ? new Date(a.event_date) : null;
        const dateB = b.event_date ? new Date(b.event_date) : null;
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;  // a has no date, push it after b
        if (!dateB) return -1; // b has no date, push it after a
        return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
    });

    // build a YYYY-MM-DD string from a Date object using local timezone
    // avoids timezone shift issues that occur with toISOString()
    const toLocalYmd = (dateObj) => {
        const yyyy = dateObj.getFullYear();
        const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
        const dd = String(dateObj.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}`;
    };

    // parse a raw date string (either YYYY-MM-DD or ISO timestamp) into a local Date object
    // strips the time portion first to avoid timezone conversion shifting the date
    const parseYmdToLocalDate = (raw) => {
        if (!raw) return null;
        // strip the time portion from ISO timestamps like "2026-03-10T00:00:00.000Z"
        const dateOnly = String(raw).split("T")[0];
        const parts = dateOnly.split("-");
        if (parts.length !== 3) return null;
        const y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
        if (!y || !m || !d) return null;
        // construct with year, month-1, day to keep it in local time
        return new Date(y, m - 1, d);
    };

    // returns a clean YYYY-MM-DD string from either a plain date or ISO timestamp
    // used when comparing event_date values against todayYmd
    const toLocalYmdFromRaw = (raw) => {
        if (!raw) return null;
        return String(raw).split("T")[0].substring(0, 10);
    };

    // normalize tags into a clean string array regardless of whether they came in as
    // a comma-separated string (from the db) or already as an array
    const normalizeTags = (rawTags) => {
        if (!rawTags) return [];
        if (Array.isArray(rawTags)) return rawTags.map(t => String(t).trim()).filter(Boolean);
        return String(rawTags).split(",").map(t => t.trim()).filter(Boolean);
    };

    // fallback tags ensure the category dropdown always has useful options
    // even when the db events don't have any tags assigned
    const fallback_tags = ["career", "free", "social", "sports", "tech"];

    // merge fallback tags with any tags found on the current events
    // deduplicates with a Set and sorts alphabetically for a clean dropdown
    const allTags = Array.from(
        new Set([...fallback_tags, ...events.flatMap(e => normalizeTags(e.tags).map(t => t.toLowerCase()))])).sort();

    // compute today's date values once so they can be reused across the date filter logic
    const todayYmd = toLocalYmd(new Date());
    const todayDate = parseYmdToLocalDate(todayYmd);
    // weekEndDate is 6 days from today (inclusive), used for the "This Week" filter
    const weekEndDate = new Date(todayDate);
    weekEndDate.setDate(weekEndDate.getDate() + 6);

    // build the final list of events to display by applying all active filters
    const recommendedEvents = sortedEvents.map((eventItem) => {
        const eventTagIds = tagIds(eventItem.tag_ids);

        const matchesPreference =
            preferences.length > 0 &&
            eventTagIds.some((tagId) => preferences.includes(tagId));

        return {
            ...eventItem,
            isRecommended: matchesPreference
        };
    });

    const filteredEvents = recommendedEvents
        .filter((eventItem) => {
            if (selectedTag === "All") return true;
            return normalizeTags(eventItem.tags)
                .map((t) => t.toLowerCase())
                .includes(selectedTag.toLowerCase());
        })
        .filter((eventItem) => {
            if (dateFilter === "all") return true;
            if (!eventItem.event_date) return false;

            if (dateFilter === "today") {
                return toLocalYmdFromRaw(eventItem.event_date) === todayYmd;
            }

            if (dateFilter === "week") {
                const eventDate = parseYmdToLocalDate(eventItem.event_date);
                if (!eventDate) return false;
                return eventDate >= todayDate && eventDate <= weekEndDate;
            }

            return true;
        });

    const displayedEvents =
        preferences.length === 0
            ? filteredEvents
            : [...filteredEvents].sort((a, b) =>
                a.isRecommended === b.isRecommended ? 0 : a.isRecommended ? -1 : 1
            );

    const hasPreferences = preferences.length > 0;
    const hasRecommendedMatches = displayedEvents.some((eventItem) => eventItem.isRecommended);
    const showBroadenMessage = hasPreferences && !hasRecommendedMatches;

    // map university names to their brand accent colours used in the top bar and chip backgrounds
    const uniColor = { UW: "#f0c040", Laurier: "#6b4fa8", Conestoga: "#2a6898", External: "#999" };

    return (
        <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

            {/* top header bar containing the page title, event count, and search controls */}
            <Box sx={{
                borderBottom: "1px solid #e8e0dc",
                backgroundColor: "#fff",
                px: { xs: 2, lg: 5 },
                py: 2,
            }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", justifyContent: "space-between" }}>
                    <Box>
                        <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
                            Events
                        </Typography>
                        {/* live count that updates as filters are applied */}
                        <Typography variant="caption" color="text.secondary">
                            {displayedEvents.length} event{displayedEvents.length !== 1 ? "s" : ""} found
                        </Typography>
                    </Box>
                    <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flex: 1, maxWidth: 500, ml: "auto" }}>
                        {/* search input — pressing Enter also triggers a search */}
                        <TextField
                            fullWidth size="small"
                            placeholder="Search events..."
                            value={searchKeyword}
                            onChange={(e) => setSearchKeyword(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                            InputProps={{
                                // search icon on the left side of the input
                                startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, color: "text.disabled" }} /></InputAdornment>,
                                // inline X button to clear the search and reload all events
                                endAdornment: searchKeyword && (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => { setSearchKeyword(""); fetchAllEvents(); }}>
                                            <ClearIcon sx={{ fontSize: 15 }} />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            }}
                        />
                        <Button variant="contained" size="small" onClick={handleSearch} sx={{ whiteSpace: "nowrap", px: 2.5, borderRadius: "20px" }}>
                            Search
                        </Button>
                        {/* clear all resets every filter and reloads the full event list */}
                        <Button variant="text" size="small" onClick={handleClear} sx={{ color: "text.secondary", whiteSpace: "nowrap", textTransform: "none" }}>
                            Clear
                        </Button>
                    </Box>
                </Box>
            </Box>

            {/* main layout: sticky sidebar filters on the left, event grid on the right */}
            <Box sx={{ display: "flex", px: { xs: 2, lg: 5 }, py: 3, gap: 3, alignItems: "flex-start" }}>

                {/* sidebar filter panel — hidden on mobile (xs), visible from md breakpoint up */}
                <Box sx={{ width: 210, flexShrink: 0, position: "sticky", top: 80, display: { xs: "none", md: "block" } }}>
                    <Paper elevation={0} sx={{ p: 2.5, border: "1px solid #e8e0dc", borderRadius: 3 }}>
                        <Stack spacing={2.5}>

                            {/* sort section — earliest or latest first */}
                            <Box>
                                <SectionLabel>Sort</SectionLabel>
                                <Stack spacing={0.75}>
                                    {[["asc", "Earliest First"], ["desc", "Latest First"]].map(([val, label]) => (
                                        <Button key={val} fullWidth variant={sortOrder === val ? "contained" : "outlined"} size="small" onClick={() => setSortOrder(val)} sx={filterBtn(sortOrder === val)}>
                                            {label}
                                        </Button>
                                    ))}
                                </Stack>
                            </Box>

                            <Divider />

                            {/* date filter section — all dates, today only, or this week */}
                            <Box>
                                <SectionLabel>Date</SectionLabel>
                                <Stack spacing={0.75}>
                                    {[["all", "All Dates"], ["today", "Today"], ["week", "This Week"]].map(([val, label]) => (
                                        <Button key={val} fullWidth variant={dateFilter === val ? "contained" : "outlined"} size="small" onClick={() => setDateFilter(val)} sx={filterBtn(dateFilter === val)}>
                                            {label}
                                        </Button>
                                    ))}
                                </Stack>
                            </Box>

                            <Divider />

                            {/* school filter — multiple universities can be selected at once */}
                            <Box>
                                <SectionLabel>School</SectionLabel>
                                <Stack spacing={0.75}>
                                    {["All", "UW", "Laurier", "Conestoga"].map((uni) => {
                                        // "All" is active when no universities are selected
                                        const isActive = uni === "All" ? selectedUniversities.length === 0 : selectedUniversities.includes(uni);
                                        return (
                                            <Button key={uni} fullWidth variant={isActive ? "contained" : "outlined"} size="small"
                                                onClick={() => {
                                                    // clicking "All" clears the university filter entirely
                                                    if (uni === "All") { setSelectedUniversities([]); fetchFilteredEvents([], region); }
                                                    else handleUniversityClick(uni);
                                                }}
                                                sx={filterBtn(isActive)}
                                            >
                                                {uni}
                                            </Button>
                                        );
                                    })}
                                </Stack>
                            </Box>

                            <Divider />

                            {/* region dropdown — filters events by the city/area they are in */}
                            <Box>
                                <SectionLabel>Region</SectionLabel>
                                <Select fullWidth value={region} size="small"
                                    onChange={(e) => { const r = e.target.value; setRegion(r); fetchFilteredEvents(selectedUniversities, r); }}
                                    sx={{ fontSize: "0.82rem" }}
                                >
                                    <MenuItem value="All">All Regions</MenuItem>
                                    {["Waterloo", "Kitchener", "Cambridge", "Regional"].map(r => (
                                        <MenuItem key={r} value={r}>{r}</MenuItem>
                                    ))}
                                </Select>
                            </Box>

                            <Divider />

                            {/* category dropdown — populated from db tags merged with fallback tags */}
                            <Box>
                                <SectionLabel>Category</SectionLabel>
                                <Select fullWidth value={selectedTag} size="small"
                                    onChange={(e) => setSelectedTag(e.target.value)}
                                    sx={{ fontSize: "0.82rem", mb: 1 }}
                                >
                                    <MenuItem value="All">All Categories</MenuItem>
                                    {allTags.map(tag => <MenuItem key={tag} value={tag} sx={{ textTransform: "capitalize" }}>{tag}</MenuItem>)}
                                </Select>
                                {/* shortcut button to quickly filter to free events only */}
                                <Button fullWidth
                                    variant={selectedTag.toLowerCase() === "free" ? "contained" : "outlined"}
                                    size="small"
                                    onClick={() => setSelectedTag(selectedTag.toLowerCase() === "free" ? "All" : "free")}
                                    sx={filterBtn(selectedTag.toLowerCase() === "free")}
                                >
                                    Free Events Only
                                </Button>
                            </Box>

                            <Divider />

                            {/* interest checkboxes — events matching a checked preference float to the top */}
                            <Box>
                                <SectionLabel>Interests</SectionLabel>
                                <FormGroup>
                                    {interestOptions.map((pref) => (
                                        <FormControlLabel
                                            key={pref.tag_id}
                                            control={
                                                <Checkbox
                                                    checked={preferences.includes(pref.tag_id)}
                                                    onChange={() => handlePreferenceChange(pref.tag_id)}
                                                    size="small"
                                                />
                                            }
                                            label={<Typography variant="body2" sx={{ fontSize: "0.82rem" }}>{pref.tag_name}</Typography>}
                                            sx={{ my: -0.25 }}
                                        />
                                    ))}
                                </FormGroup>

                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={handleClearPreferences}
                                    sx={{ mt: 1, textTransform: "none", borderRadius: "8px" }}
                                >
                                    Clear all
                                </Button>
                            </Box>

                        </Stack>
                    </Paper>
                </Box>

                {/* event card grid — 1 col on mobile, 2 on tablet, 3 on desktop */}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    {showBroadenMessage && (
                        <Paper
                            elevation={0}
                            sx={{
                                mb: 2,
                                p: 2,
                                borderRadius: 3,
                                border: "1px solid #e8e0dc",
                                backgroundColor: "#fff7f5"
                            }}
                        >
                            <Typography variant="body2" color="text.secondary">
                                No events currently match your interests. Try broadening your preferences to discover more activities.
                            </Typography>
                        </Paper>
                    )}

                    {/* empty state shown when no events pass all active filters */}
                    {displayedEvents.length === 0 ? (
                        <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
                            <Typography variant="h6" color="text.secondary" fontWeight={500}>No events found</Typography>
                            <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>Try adjusting your filters</Typography>
                            <Button variant="outlined" size="small" onClick={handleClear} sx={{ mt: 2 }}>Clear filters</Button>
                        </Paper>
                    ) : (
                        <Grid container spacing={2}>
                            {displayedEvents.map((eventItem) => {
                                // check if the user is already following this event's organizer
                                const isFollowing = followedOrganizers.some(o => o.organizer_id === eventItem.organizer_id);
                                // check if the user has already registered for this event
                                const isRegistered = registeredEvents.includes(eventItem.event_id);
                                // check if the user has already reported this event
                                const isReported = reportedEvents.includes(eventItem.event_id);
                                // fall back to "External" if the event has no university listed
                                const uniKey = eventItem.university?.trim() || "External";
                                // look up the accent colour for this university, fall back to grey
                                const accentColor = uniColor[uniKey] || uniColor.External;

                                return (
                                    <Grid item xs={12} sm={6} lg={4} key={eventItem.event_id}>
                                        <Paper elevation={0} sx={{
                                            border: "1px solid",
                                            // registered events get a green border to make them stand out
                                            borderColor: isRegistered ? "#8fcaaa" : "#e8e0dc",
                                            borderRadius: 3,
                                            overflow: "hidden",
                                            height: "100%",
                                            display: "flex",
                                            flexDirection: "column",
                                            transition: "box-shadow 0.2s, transform 0.15s",
                                            // lift the card slightly on hover to indicate it's interactive
                                            "&:hover": {
                                                boxShadow: "0 6px 24px rgba(0,0,0,0.09)",
                                                transform: "translateY(-2px)",
                                            }
                                        }}>
                                            {/* coloured top bar — gold for UW, purple for Laurier, blue for Conestoga */}
                                            <Box sx={{ height: 4, backgroundColor: accentColor }} />

                                            <Box sx={{ p: 2.5, flex: 1, display: "flex", flexDirection: "column" }}>

                                                {/* top section: university chip, status badges, and event title */}
                                                <Box sx={{ mb: 1.5 }}>
                                                    <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 0.75 }}>
                                                        {/* university chip with a tinted background matching the accent colour */}
                                                        {uniKey !== "External" && (
                                                            <Chip label={uniKey} size="small" sx={{
                                                                fontSize: "0.65rem",
                                                                backgroundColor: accentColor + "30",
                                                                color: "text.primary",
                                                                fontWeight: 700,
                                                            }} />
                                                        )}
                                                        {/* green "Registered" badge shown once the user has registered */}
                                                        {isRegistered && <Chip label="Registered" color="success" size="small" />}
                                                        {/* "For You" badge shown when the event matches the user's interests */}
                                                        {eventItem.isRecommended && <Chip label="For You" color="primary" size="small" />}
                                                        {/* orange "Reported" badge shown once the user reports an event */}
                                                        {isReported && <Chip label="Reported" color="warning" size="small" />}
                                                    </Box>
                                                    <Typography sx={{ fontSize: "0.95rem", fontWeight: 700, lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                                                        {eventItem.title}
                                                    </Typography>
                                                </Box>

                                                {/* middle section: date, time, location, and organizer info */}
                                                <Stack spacing={0.5} sx={{ mb: 2, flex: 1 }}>
                                                    {/* date row — shows end date too if the event spans multiple days */}
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                        <CalendarTodayIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                                                            {formatDate(eventItem.event_date)}
                                                            {eventItem.end_date && eventItem.end_date !== eventItem.event_date ? ` – ${formatDate(eventItem.end_date)}` : ""}
                                                        </Typography>
                                                    </Box>
                                                    {/* time row — only rendered if the event has a start time */}
                                                    {eventItem.event_time && (
                                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                            <AccessTimeIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                                                                {formatTime(eventItem.event_time)}{eventItem.end_time ? ` – ${formatTime(eventItem.end_time)}` : ""}
                                                            </Typography>
                                                        </Box>
                                                    )}
                                                    {/* location row — only rendered if a location is provided */}
                                                    {eventItem.location && (
                                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                            <LocationOnIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }} noWrap>
                                                                {eventItem.location}
                                                            </Typography>
                                                        </Box>
                                                    )}
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                        <GroupsIcon sx={{ fontSize: 12, color: "primary.main" }} />
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                                                            Capacity: {eventItem.capacity == null ? "Not Specified" : eventItem.capacity}
                                                        </Typography>
                                                    </Box>
                                                    {/* organizer name, region, and bookmark count condensed into one line */}
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                                        <PersonIcon sx={{ fontSize: 12, color: "text.disabled" }} />
                                                        <Typography variant="caption" color="text.disabled" sx={{ fontSize: "0.75rem" }} noWrap>
                                                            {eventItem.organizer_name || "Unknown"} · {eventItem.region || "–"} · {eventItem.bookmark_count || 0} saves
                                                        </Typography>
                                                    </Box>
                                                </Stack>

                                                <Divider sx={{ mb: 1.5 }} />

                                                {/* bottom section: action buttons */}
                                                <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", alignItems: "center" }}>
                                                    {/* follow/unfollow organizer — turns red when already following */}
                                                    <Button size="small"
                                                        variant={isFollowing ? "contained" : "outlined"}
                                                        color={isFollowing ? "error" : "primary"}
                                                        onClick={() => isFollowing ? handleUnfollowOrganizer(eventItem.organizer_id) : handleFollowOrganizer(eventItem.organizer_id)}
                                                        sx={{ fontSize: "0.72rem", px: 1.2, py: 0.4, borderRadius: "8px", minWidth: "unset", textTransform: "none" }}
                                                    >
                                                        {isFollowing ? "Unfollow" : "Follow"}
                                                    </Button>
                                                    {/* bookmark icon button — saves event without registering */}
                                                    <Tooltip title="Bookmark">
                                                        <IconButton size="small" onClick={() => handleBookmark(eventItem.event_id)}
                                                            sx={{ border: "1px solid #e8e0dc", borderRadius: "8px", p: 0.5 }}>
                                                            <BookmarkBorderIcon sx={{ fontSize: 15 }} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    {/* share via email icon button */}
                                                    <Tooltip title="Share via Email">
                                                        <IconButton size="small" onClick={() => handleShare(eventItem)}
                                                            title="Share via Email"
                                                            sx={{ border: "1px solid #e8e0dc", borderRadius: "8px", p: 0.5 }}>
                                                            <ShareIcon sx={{ fontSize: 15 }} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    {/* report/unreport button */}
                                                    <Button size="small"
                                                        variant={isReported ? "contained" : "outlined"}
                                                        color={isReported ? "warning" : "error"}
                                                        startIcon={<ReportProblemOutlinedIcon sx={{ fontSize: "14px !important" }} />}
                                                        onClick={() => isReported ? handleUnreport(eventItem.event_id) : handleReport(eventItem.event_id)}
                                                        sx={{ fontSize: "0.72rem", px: 1.2, py: 0.4, borderRadius: "8px", minWidth: "unset", textTransform: "none" }}
                                                    >
                                                        {isReported ? "Unreport" : "Report"}
                                                    </Button>
                                                    {/* register button — floats to the right, becomes disabled once clicked */}
                                                    {eventItem.is_full && !isRegistered ? (
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            color="error"
                                                            disabled
                                                            sx={{
                                                                fontSize: "0.72rem",
                                                                px: 1.2,
                                                                py: 0.4,
                                                                borderRadius: "8px",
                                                                ml: "auto",
                                                                minWidth: "unset",
                                                                textTransform: "none"
                                                            }}
                                                        >
                                                            Event Full
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            size="small"
                                                            variant={isRegistered ? "contained" : "outlined"}
                                                            color={isRegistered ? "success" : "primary"}
                                                            startIcon={<HowToRegIcon sx={{ fontSize: "14px !important" }} />}
                                                            onClick={() =>
                                                                isRegistered
                                                                    ? handleUnregister(eventItem.event_id)
                                                                    : handleRegister(eventItem.event_id)
                                                            }
                                                            sx={{
                                                                fontSize: "0.72rem",
                                                                px: 1.2,
                                                                py: 0.4,
                                                                borderRadius: "8px",
                                                                ml: "auto",
                                                                minWidth: "unset",
                                                                textTransform: "none"
                                                            }}
                                                        >
                                                            {isRegistered ? "Unregister" : "Register"}
                                                        </Button>
                                                    )}
                                                </Box>
                                            </Box>
                                        </Paper>
                                    </Grid>
                                );
                            })}
                        </Grid>
                    )}
                </Box>
            </Box>

            {/* custom report modal so we can fully control copy and styling */}
            <Dialog open={reportDialogOpen} onClose={() => setReportDialogOpen(false)} fullWidth maxWidth="sm">
                <DialogTitle>Report Event</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        Please enter why you are reporting this event.
                    </Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        multiline
                        minRows={3}
                        value={reportDescription}
                        onChange={(e) => setReportDescription(e.target.value)}
                        placeholder="Describe the issue..."
                    />
                </DialogContent>
                <DialogActions>
                    {/* cancel closes the modal and clears pending report state */}
                    <Button onClick={() => {
                        setReportDialogOpen(false);
                        setReportTargetEventId(null);
                        setReportDescription("");
                    }}>
                        Cancel
                    </Button>
                    {/* submit sends the description to the backend */}
                    <Button variant="contained" color="error" onClick={submitReport}>
                        Submit Report
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}

export default EventFeed;