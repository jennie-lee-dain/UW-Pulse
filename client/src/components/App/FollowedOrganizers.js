// import necessary modules
import React, { useEffect, useState, useContext } from "react";
import { Typography, Box, Paper, Stack, Chip, Divider, Avatar } from "@mui/material";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PersonIcon from "@mui/icons-material/Person";
import GroupIcon from "@mui/icons-material/Group";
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

// followed organizers page component — shows events from organizers the user follows
function FollowedOrganizers() {
  // state for events from followed organizers
  const [events, setEvents] = useState([]);
  const firebase = useContext(FirebaseContext);
  const currentUser = firebase?.auth?.currentUser;

  // fetch all events from followed organizers on mount
  useEffect(() => {
    const fetchFollowedEvents = async () => {
      if (!currentUser) return;
      try {
        const response = await fetch(`/api/followed-organizers/${currentUser.email}/events`);
        const data = await response.json();
        if (response.ok) setEvents(data);
        else setEvents([]);
      } catch (error) {
        console.error("Error fetching followed organizer events:", error);
        setEvents([]);
      }
    };
    fetchFollowedEvents();
  }, [currentUser]);

  // map university names to their brand accent colours
  const uniColor = { UW: "#f0c040", Laurier: "#6b4fa8", Conestoga: "#2a6898", External: "#999" };

  // group the flat events array into an object keyed by organizer name
  const byOrganizer = events.reduce((acc, event) => {
    const key = event.organizer_name || "Unknown Organizer";
    if (!acc[key]) acc[key] = [];
    acc[key].push(event);
    return acc;
  }, {});

  const organizerNames = Object.keys(byOrganizer);

  return (
    <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

      {/* page header with organizer and event counts */}
      <Box sx={{ borderBottom: "1px solid #e8e0dc", backgroundColor: "#fff", px: { xs: 3, lg: 6 }, py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
          Followed Organizers
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {organizerNames.length} organizer{organizerNames.length !== 1 ? "s" : ""} followed · {events.length} upcoming event{events.length !== 1 ? "s" : ""}
        </Typography>
      </Box>

      <Box sx={{ px: { xs: 3, lg: 6 }, py: 4 }}>
        {/* empty state when the user hasn't followed any organizers yet */}
        {events.length === 0 ? (
          <Paper elevation={0} sx={{ p: 8, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
            <GroupIcon sx={{ fontSize: 36, color: "text.disabled", mb: 1.5 }} />
            <Typography variant="h6" color="text.secondary" fontWeight={500}>
              No followed organizers yet
            </Typography>
            <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5 }}>
              Follow organizers from the Events page to see their upcoming events here.
            </Typography>
          </Paper>
        ) : (
          // render one section per organizer, each with their own event grid
          <Stack spacing={5}>
            {organizerNames.map((organizerName) => {
              const organizerEvents = byOrganizer[organizerName];

              return (
                <Box key={organizerName}>
                  {/* organizer header row with avatar, name, and event count */}
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2.5 }}>
                    {/* avatar uses the first letter of the organizer's name */}
                    <Avatar sx={{ width: 36, height: 36, backgroundColor: "primary.main", fontSize: "0.85rem", fontWeight: 700 }}>
                      {organizerName.charAt(0)}
                    </Avatar>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1.2 }}>
                        {organizerName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {organizerEvents.length} event{organizerEvents.length !== 1 ? "s" : ""}
                      </Typography>
                    </Box>
                  </Box>

                  {/* event card grid for this organizer — 1 col on mobile, 2 on tablet, 3 on desktop */}
                  <Box sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr 1fr 1fr" },
                    gap: 2,
                  }}>
                    {organizerEvents.map((eventItem) => {
                      const uniKey = eventItem.university?.trim() || "External";
                      const accentColor = uniColor[uniKey] || uniColor.External;

                      return (
                        <Paper
                          key={eventItem.event_id}
                          elevation={0}
                          sx={{
                            border: "1px solid #e8e0dc",
                            borderRadius: 3,
                            overflow: "hidden",
                            display: "flex",
                            flexDirection: "column",
                            transition: "box-shadow 0.2s, transform 0.15s",
                            "&:hover": {
                              boxShadow: "0 6px 24px rgba(0,0,0,0.09)",
                              transform: "translateY(-2px)",
                            }
                          }}
                        >
                          {/* coloured top bar identifying the university */}
                          <Box sx={{ height: 4, backgroundColor: accentColor }} />

                          <Box sx={{ p: 2.5, flex: 1, display: "flex", flexDirection: "column" }}>
                            {/* university chip and event title */}
                            <Box sx={{ mb: 1.5 }}>
                              <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 0.75 }}>
                                {uniKey !== "External" && (
                                  <Chip label={uniKey} size="small" sx={{
                                    fontSize: "0.65rem", fontWeight: 700,
                                    backgroundColor: accentColor + "30",
                                    color: "text.primary",
                                  }} />
                                )}
                              </Box>
                              <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.35, letterSpacing: "-0.01em" }}>
                                {eventItem.title}
                              </Typography>
                            </Box>

                            {/* date, time, location, and region meta rows */}
                            <Stack spacing={0.5} sx={{ flex: 1, mb: 2 }}>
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
                              {/* region shown as a small dimmed line at the bottom */}
                              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                                <PersonIcon sx={{ fontSize: 12, color: "text.disabled" }} />
                                <Typography variant="caption" color="text.disabled" sx={{ fontSize: "0.75rem" }}>
                                  {eventItem.region || "Unknown region"}
                                </Typography>
                              </Box>
                            </Stack>
                          </Box>
                        </Paper>
                      );
                    })}
                  </Box>

                  {/* divider between each organizer section */}
                  <Divider sx={{ mt: 4 }} />
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );
}

export default FollowedOrganizers;