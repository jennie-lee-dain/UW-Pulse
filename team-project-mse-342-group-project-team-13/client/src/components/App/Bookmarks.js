// import necessary modules
import React, { useEffect, useState, useContext } from "react";
import {Typography, Button, Box, TextField, Select, MenuItem, Paper, Stack, Divider, Chip, InputAdornment, IconButton} from "@mui/material";
import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import { FirebaseContext } from "../Firebase";

// converts a raw ISO date string into a readable format like "Mar 10, 2026"
const formatDate = (raw) => {
  if (!raw) return "Date not listed";
  const d = new Date(raw);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

// converts a raw time string like "17:30:00" into a readable format like "5:30 PM"
const formatTime = (time) => {
  if (!time) return null;
  const [h, m] = time.split(":");
  const date = new Date();
  date.setHours(+h, +m);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

// bookmarks page component
function Bookmarks() {
  // state variables
  const [bookmarkedEvents, setBookmarkedEvents] = useState([]);
  const [folders, setFolders] = useState([]);
  const [newFolderName, setNewFolderName] = useState("");
  const [selectedFolderView, setSelectedFolderView] = useState("all");
  const [folderEvents, setFolderEvents] = useState([]);
  const [selectedFolders, setSelectedFolders] = useState({});
  const [registeredEvents, setRegisteredEvents] = useState([]);

  const firebase = useContext(FirebaseContext);
  const currentUser = firebase?.auth?.currentUser;

  // fetch bookmarks, folders, and registered events from api and localStorage on mount
  useEffect(() => {
    const loadPageData = async () => {
      if (!currentUser) return;
      try {
        const bookmarkResponse = await fetch(`/api/bookmarks/${currentUser.email}`);
        const bookmarkData = await bookmarkResponse.json();
        setBookmarkedEvents(bookmarkData);
      } catch (error) {
        console.error("Error fetching bookmarks:", error);
        setBookmarkedEvents([]);
      }
      try {
        const folderResponse = await fetch(`/api/bookmark-folders/${currentUser.email}`);
        const folderData = await folderResponse.json();
        setFolders(folderData);
      } catch (error) {
        console.error("Error fetching folders:", error);
        setFolders([]);
      }
      // load registered event ids
      try {
        const regResponse = await fetch(`/api/registered/${encodeURIComponent(currentUser.email)}`);
        const regData = await regResponse.json();

        if (regResponse.ok) {
          setRegisteredEvents(Array.isArray(regData) ? regData : []);
        } else {
          console.error(regData.error || "Failed to load registered events");
          setRegisteredEvents([]);
        }
      } catch (error) {
        console.error("Error loading registered events:", error);
        setRegisteredEvents([]);
      }
    };
    loadPageData();
  }, [currentUser]);

  // fetch events for the currently selected folder whenever the folder view changes
  useEffect(() => {
    const loadFolderEvents = async () => {
      // "all" and "registered" are virtual views — no api call needed
      if (selectedFolderView === "all" || selectedFolderView === "registered") {
        setFolderEvents([]);
        return;
      }
      try {
        const response = await fetch(`/api/bookmark-folders/${selectedFolderView}/events`);
        const data = await response.json();
        setFolderEvents(data);
      } catch (error) {
        console.error("Error fetching folder events:", error);
        setFolderEvents([]);
      }
    };
    loadFolderEvents();
  }, [selectedFolderView]);

  // create a new folder for the current user
  const handleCreateFolder = async () => {
    if (!currentUser || newFolderName.trim() === "") return;
    try {
      const response = await fetch("/api/bookmark-folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: currentUser.email, folder_name: newFolderName })
      });
      const data = await response.json();
      if (!response.ok) { console.error(data.error); return; }
      setFolders([...folders, data]);
      setNewFolderName("");
    } catch (error) {
      console.error("Create folder error:", error);
    }
  };

  // assign an event to a folder
  const handleAssignToFolder = async (folderId, eventId) => {
    if (!folderId) return;
    try {
      const response = await fetch("/api/bookmark-folders/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder_id: folderId, event_id: eventId })
      });
      const data = await response.json();
      if (!response.ok) { console.error(data.error); return; }
      setSelectedFolders({ ...selectedFolders, [eventId]: folderId });
      // refresh the folder events list if currently viewing a specific folder
      if (selectedFolderView !== "all") {
        const refreshResponse = await fetch(`/api/bookmark-folders/${selectedFolderView}/events`);
        const refreshData = await refreshResponse.json();
        setFolderEvents(refreshData);
      }
    } catch (error) {
      console.error("Assign folder error:", error);
    }
  };

  // remove an event from a specific folder (moves it back to general bookmarks)
  const handleRemoveFromFolder = async (folderId, eventId) => {
    try {
      const response = await fetch("/api/bookmark-folders/assign", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder_id: folderId, event_id: eventId })
      });
      const data = await response.json();
      if (!response.ok) { console.error(data.error); return; }
      setFolderEvents(folderEvents.filter((e) => e.event_id !== eventId));
      setSelectedFolders({ ...selectedFolders, [eventId]: "" });
    } catch (error) {
      console.error("Remove from folder error:", error);
    }
  };

  // remove an event from all bookmarks entirely
  const handleRemoveBookmark = async (eventId) => {
    if (!currentUser) return;
    try {
      const response = await fetch("/api/bookmarks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: currentUser.email, event_id: eventId })
      });
      const data = await response.json();
      if (!response.ok) { console.error(data.error); return; }
      setBookmarkedEvents(bookmarkedEvents.filter((e) => e.event_id !== eventId));
      setFolderEvents(folderEvents.filter((e) => e.event_id !== eventId));
      const updated = { ...selectedFolders };
      delete updated[eventId];
      setSelectedFolders(updated);
    } catch (error) {
      console.error("Remove bookmark error:", error);
    }
  };

  // delete a folder and reassign any events in it back to general bookmarks
  const handleDeleteFolder = async (folderId) => {
    try {
      const response = await fetch(`/api/bookmark-folders/${folderId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) { console.error(data.error); return; }
      setFolders(folders.filter((f) => f.folder_id !== folderId));
      // clear the folder assignment for any events that were in the deleted folder
      const updated = { ...selectedFolders };
      Object.keys(updated).forEach((id) => { if (updated[id] === folderId) updated[id] = ""; });
      setSelectedFolders(updated);
      // if we were viewing the deleted folder, fall back to all bookmarks
      if (selectedFolderView === folderId) setSelectedFolderView("all");
      // refresh the bookmark list in case it changed
      if (currentUser) {
        const res = await fetch(`/api/bookmarks/${encodeURIComponent(currentUser.email)}`);
        setBookmarkedEvents(await res.json());
      }
    } catch (error) {
      console.error("Delete folder error:", error);
    }
  };

  // unregister clears the registered tag and removes the bookmark
  const handleUnregister = async (eventId) => {
    if (!currentUser?.email) return;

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
        console.error(data.error || "Failed to unregister");
        return;
      }

      setRegisteredEvents((prev) => prev.filter((id) => id !== eventId));
    } catch (error) {
      console.error("Unregister error:", error);
    }
  };

  // derive the registered events list by cross-referencing bookmarks with registered ids
  const registeredEventObjects = bookmarkedEvents.filter((e) => registeredEvents.includes(e.event_id));
  const isRegisteredFolder = selectedFolderView === "registered";

  // determine which events to display based on the active folder view
  const displayedEvents =
    selectedFolderView === "all" ? bookmarkedEvents
    : isRegisteredFolder ? registeredEventObjects
    : folderEvents;

  // map university names to their brand accent colours
  const uniColor = { UW: "#f0c040", Laurier: "#6b4fa8", Conestoga: "#2a6898", External: "#999" };

  // reusable folder tab button with optional count badge
  const FolderTab = ({ label, value, color = "primary", count }) => {
    const isActive = selectedFolderView === value;
    return (
      <Button
        variant={isActive ? "contained" : "outlined"}
        color={color}
        size="small"
        startIcon={isActive ? <FolderOpenIcon sx={{ fontSize: 15 }} /> : <FolderIcon sx={{ fontSize: 15 }} />}
        onClick={() => setSelectedFolderView(value)}
        sx={{
          borderRadius: "8px",
          textTransform: "none",
          fontSize: "0.82rem",
          fontWeight: isActive ? 700 : 400,
          px: 1.5, py: 0.6,
        }}
      >
        {label}
        {count > 0 && (
          <Chip label={count} size="small" sx={{
            ml: 0.75, height: 18, fontSize: "0.65rem", fontWeight: 700,
            backgroundColor: isActive ? "rgba(255,255,255,0.3)" : "divider",
            color: isActive ? "#fff" : "text.secondary",
          }} />
        )}
      </Button>
    );
  };

  return (
    <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

      {/* page header with title, event count, new folder input, and folder tabs */}
      <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
              Bookmarks
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {bookmarkedEvents.length} saved event{bookmarkedEvents.length !== 1 ? "s" : ""}
            </Typography>
          </Box>

          {/* new folder creation input and button */}
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <TextField
              size="small"
              placeholder="New folder name..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
              InputProps={{
                startAdornment: <InputAdornment position="start"><FolderIcon sx={{ fontSize: 16, color: "text.disabled" }} /></InputAdornment>,
              }}
              sx={{ width: 220 }}
            />
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon sx={{ fontSize: 16 }} />}
              onClick={handleCreateFolder}
              sx={{ borderRadius: "8px", textTransform: "none", px: 2 }}
            >
              Add Folder
            </Button>
          </Box>
        </Box>

        {/* folder tab row — all bookmarks, registered virtual folder, user-created folders */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2.5 }}>
          <FolderTab label="All Bookmarks" value="all" count={bookmarkedEvents.length} />
          <FolderTab label="Registered" value="registered" color="success" count={registeredEvents.length} />
          {folders.map((folder) => (
            <Box key={folder.folder_id} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <FolderTab label={folder.folder_name} value={folder.folder_id} />
              {/* delete button for user-created folders */}
              <IconButton
                size="small"
                onClick={() => handleDeleteFolder(folder.folder_id)}
                sx={{ color: "text.disabled", "&:hover": { color: "error.main" }, p: 0.4 }}
              >
                <DeleteOutlineIcon sx={{ fontSize: 15 }} />
              </IconButton>
            </Box>
          ))}
        </Box>
      </Box>

      {/* main content area */}
      <Box sx={{ px: { xs: 3, lg: 6 }, py: 4 }}>
        {/* empty state when there are no events to display in the current view */}
        {displayedEvents.length === 0 ? (
          <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
            <BookmarkIcon sx={{ fontSize: 36, color: "text.disabled", mb: 1.5 }} />
            <Typography variant="h6" color="text.secondary" fontWeight={500}>
              {isRegisteredFolder ? "No registered events yet" : "No bookmarks here yet"}
            </Typography>
            <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>
              {isRegisteredFolder ? "Register for events on the Events page." : "Save events from the Events page."}
            </Typography>
          </Paper>
        ) : (
          // event card grid — 1 col on mobile, 2 on tablet, 3 on desktop
          <Box sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr 1fr 1fr" },
            gap: 2,
          }}>
            {displayedEvents.map((eventItem) => {
              const isRegistered = registeredEvents.includes(eventItem.event_id);
              const uniKey = eventItem.university?.trim() || "External";
              const accentColor = uniColor[uniKey] || uniColor.External;

              return (
                <Paper
                  key={eventItem.event_id}
                  elevation={0}
                  sx={{
                    border: "1px solid",
                    // green border for registered events, default for others
                    borderColor: isRegistered ? "#8fcaaa" : "#e8e0dc",
                    borderRadius: 3,
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    transition: "box-shadow 0.2s",
                    "&:hover": { boxShadow: "0 4px 16px rgba(0,0,0,0.08)" },
                  }}
                >
                  {/* coloured top bar identifying the university */}
                  <Box sx={{ height: 4, backgroundColor: accentColor }} />

                  <Box sx={{ p: 2.5, flex: 1, display: "flex", flexDirection: "column" }}>
                    {/* title with university and registered chips */}
                    <Box sx={{ mb: 1.5 }}>
                      <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 0.75 }}>
                        {uniKey !== "External" && (
                          <Chip label={uniKey} size="small" sx={{
                            fontSize: "0.65rem", fontWeight: 700,
                            backgroundColor: accentColor + "30",
                            color: "text.primary",
                          }} />
                        )}
                        {isRegistered && <Chip label="Registered" color="success" size="small" />}
                      </Box>
                      <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                        {eventItem.title}
                      </Typography>
                    </Box>

                    {/* date, time, location, and university/region meta rows */}
                    <Stack spacing={0.5} sx={{ mb: 2, flex: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                        <CalendarTodayIcon sx={{ fontSize: 12, color: "primary.main" }} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                          {formatDate(eventItem.event_date)}
                          {eventItem.end_date && eventItem.end_date !== eventItem.event_date ? ` – ${formatDate(eventItem.end_date)}` : ""}
                        </Typography>
                      </Box>
                      {eventItem.event_time && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                          <AccessTimeIcon sx={{ fontSize: 12, color: "primary.main" }} />
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                            {formatTime(eventItem.event_time)}{eventItem.end_time ? ` – ${formatTime(eventItem.end_time)}` : ""}
                          </Typography>
                        </Box>
                      )}
                      {eventItem.location && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                          <LocationOnIcon sx={{ fontSize: 12, color: "primary.main" }} />
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }} noWrap>
                            {eventItem.location}
                          </Typography>
                        </Box>
                      )}
                      <Typography variant="caption" color="text.disabled" sx={{ fontSize: "0.75rem" }}>
                        {uniKey !== "External" ? uniKey : "External"} · {eventItem.region || "Unknown region"}
                      </Typography>
                    </Stack>

                    <Divider sx={{ mb: 1.5 }} />

                    {/* folder assignment dropdown — only shown in the all bookmarks view */}
                    {selectedFolderView === "all" && folders.length > 0 && (
                      <Select
                        value={selectedFolders[eventItem.event_id] || ""}
                        displayEmpty
                        size="small"
                        onChange={(e) => handleAssignToFolder(e.target.value, eventItem.event_id)}
                        sx={{ fontSize: "0.78rem", mb: 1.5, borderRadius: "8px" }}
                      >
                        <MenuItem value="" sx={{ fontSize: "0.78rem" }}>Move to folder...</MenuItem>
                        {folders.map((folder) => (
                          <MenuItem key={folder.folder_id} value={folder.folder_id} sx={{ fontSize: "0.78rem" }}>
                            {folder.folder_name}
                          </MenuItem>
                        ))}
                      </Select>
                    )}

                    {/* action buttons — vary depending on which folder view is active */}
                    <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                      {/* remove from folder button — only shown inside a user-created folder */}
                      {selectedFolderView !== "all" && !isRegisteredFolder && (
                        <Button size="small" variant="outlined"
                          onClick={() => handleRemoveFromFolder(selectedFolderView, eventItem.event_id)}
                          sx={{ fontSize: "0.72rem", borderRadius: "8px", textTransform: "none" }}
                        >
                          Remove from Folder
                        </Button>
                      )}
                      {/* unregister button — only shown in the registered virtual folder */}
                      {isRegisteredFolder && (
                        <Button size="small" variant="outlined" color="warning"
                          onClick={() => handleUnregister(eventItem.event_id)}
                          sx={{ fontSize: "0.72rem", borderRadius: "8px", textTransform: "none" }}
                        >
                          Unregister
                        </Button>
                      )}
                      {/* remove from bookmarks — hidden in registered folder since unregister already does this */}
                      {!isRegisteredFolder && (
                        <Button size="small" variant="outlined" color="error"
                          startIcon={<DeleteOutlineIcon sx={{ fontSize: "14px !important" }} />}
                          onClick={() => handleRemoveBookmark(eventItem.event_id)}
                          sx={{ fontSize: "0.72rem", borderRadius: "8px", textTransform: "none", ml: "auto" }}
                        >
                          Remove
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Paper>
              );
            })}
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default Bookmarks;