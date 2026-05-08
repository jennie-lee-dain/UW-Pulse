// import necessary modules
import React, { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { Typography, Box, Paper, Chip, Divider, CircularProgress, Stack, Alert, Button } from "@mui/material";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import SchoolIcon from "@mui/icons-material/School";
import EventIcon from "@mui/icons-material/Event";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import WarningIcon from "@mui/icons-material/Warning";
import { BarChart } from "@mui/x-charts/BarChart";
import { LineChart } from "@mui/x-charts/LineChart";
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

// reusable stat card component showing an icon, a number, and a label
function StatCard({ icon, label, value }) {
  return (
    <Paper elevation={0} sx={{
      flex: 1,
      p: 3,
      display: "flex",
      alignItems: "center",
      gap: 2.5,
      borderRadius: 3,
      border: "1px solid #e8e0dc",
      minWidth: 160,
      transition: "box-shadow 0.2s",
      "&:hover": { boxShadow: "0 4px 16px rgba(0,0,0,0.07)" },
    }}>
      {/* icon circle with soft primary background */}
      <Box sx={{
        width: 44, height: 44,
        borderRadius: 2.5,
        backgroundColor: "#fdf0ee",
        display: "flex", alignItems: "center", justifyContent: "center",
        color: "primary.main", flexShrink: 0,
      }}>
        {icon}
      </Box>
      {/* numeric value and descriptive label */}
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1, letterSpacing: "-0.03em" }}>
          {value}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.3, fontSize: "0.82rem" }}>
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

// reusable event card used in upcoming and recently added grids
function EventCard({ event, onClick }) {
  // map university names to their brand accent colours
  const uniColor = { UW: "#f0c040", Laurier: "#6b4fa8", Conestoga: "#2a6898" };
  const uniKey = event.university?.trim();
  // fall back to a neutral border colour if the university isn't in the map
  const accentColor = uniColor[uniKey] || "#e8e0dc";

  return (
    <Paper
      onClick={onClick}
      elevation={0}
      sx={{
        borderRadius: 3,
        border: "1px solid #e8e0dc",
        overflow: "hidden",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        transition: "box-shadow 0.2s, transform 0.15s",
        "&:hover": {
          boxShadow: "0 6px 24px rgba(0,0,0,0.09)",
          transform: "translateY(-2px)",
        },
      }}>
      {/* coloured top bar that identifies the university */}
      <Box sx={{ height: 4, backgroundColor: accentColor }} />

      <Box sx={{ p: 2.5, flex: 1, display: "flex", flexDirection: "column" }}>
        {/* title row with optional university chip on the right */}
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1, mb: 1.5 }}>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: "0.95rem", letterSpacing: "-0.01em", flex: 1 }}>
            {event.title}
          </Typography>
          {uniKey && (
            <Chip label={uniKey} size="small" sx={{
              fontSize: "0.65rem", fontWeight: 700,
              backgroundColor: accentColor + "30",
              color: "text.primary", flexShrink: 0,
            }} />
          )}
        </Box>

        {/* date, time, and location meta rows */}
        <Stack spacing={0.5} sx={{ flex: 1 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <CalendarTodayIcon sx={{ fontSize: 12, color: "primary.main" }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
              {formatDate(event.event_date)}
            </Typography>
          </Box>
          {event.event_time && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <AccessTimeIcon sx={{ fontSize: 12, color: "primary.main" }} />
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }}>
                {formatTime(event.event_time)}{event.end_time ? ` – ${formatTime(event.end_time)}` : ""}
              </Typography>
            </Box>
          )}
          {event.location && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: "auto", pt: 1.5, borderTop: "1px solid #e8e0dc" }}>
              <LocationOnIcon sx={{ fontSize: 12, color: "text.disabled" }} />
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.78rem" }} noWrap>
                {event.location}
              </Typography>
            </Box>
          )}
        </Stack>
      </Box>
    </Paper>
  );
}

// main dashboard component showing stats, charts, upcoming events, and recently added events
function Dashboard() {
  // state for events data and loading status
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState("student");
  const [verificationStatus, setVerificationStatus] = useState(null);
  const navigate = useNavigate();
  const firebase = useContext(FirebaseContext);
  const currentUser = firebase?.auth?.currentUser;

  // fetch all events from the api on mount
  useEffect(() => {
    fetch("/api/events")
      .then((res) => res.json())
      .then((data) => { setEvents(data); setLoading(false); })
      .catch((err) => { console.error(err); setLoading(false); });
  }, []);

  // fetch user details and verification status
  useEffect(() => {
    if (!currentUser?.email) {
      setUserRole("student");
      return;
    }

    const fetchUserData = async () => {
      try {
        const response = await fetch(`/api/organizer-verification-request?email=${encodeURIComponent(currentUser.email)}`);
        const data = await response.json();

        if (response.ok) {
          setUserRole(data.role || "student");
          setVerificationStatus(data);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };

    fetchUserData();
  }, [currentUser?.email]);

  // get current date for comparing against event dates
  const now = new Date();

  // filter to upcoming events only, sorted by date asc, limited to 6
  const upcoming = events
    .filter((e) => e.event_date && new Date(e.event_date) >= now)
    .sort((a, b) => new Date(a.event_date) - new Date(b.event_date))
    .slice(0, 6);

  // sort by event_id descending to get most recently added, limited to 6
  const recentlyAdded = [...events]
    .sort((a, b) => b.event_id - a.event_id)
    .slice(0, 6);

  // stat card values
  const totalEvents = events.length;
  const upcomingCount = events.filter((e) => e.event_date && new Date(e.event_date) >= now).length;
  const universities = new Set(events.map((e) => e.university).filter(Boolean)).size;

  // build month label and count arrays for the line chart
  const monthCounts = {};
  events.forEach((e) => {
    if (!e.event_date) return;
    const key = new Date(e.event_date).toLocaleDateString("en-US", { month: "short", year: "numeric" });
    monthCounts[key] = (monthCounts[key] || 0) + 1;
  });
  const monthLabels = Object.keys(monthCounts);
  const monthData = Object.values(monthCounts);

  // build region label and count arrays for the bar chart in a fixed display order
  const regionOrder = ["Waterloo", "Kitchener", "Cambridge", "Regional", "Unknown"];
  const regionCounts = {};
  events.forEach((e) => {
    const r = e.region || "Unknown";
    regionCounts[r] = (regionCounts[r] || 0) + 1;
  });
  // only include regions that actually have events
  const regionLabels = regionOrder.filter((r) => regionCounts[r]);
  const regionData = regionLabels.map((r) => regionCounts[r]);

  // show a centered spinner while events are loading
  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  // reusable section header used above each grid
  const SectionHeader = ({ title }) => (
    <Box sx={{ mb: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: "-0.02em" }}>
        {title}
      </Typography>
    </Box>
  );

  // reusable empty state card shown when a section has no events
  const EmptyState = ({ message }) => (
    <Paper elevation={0} sx={{ p: 6, borderRadius: 3, border: "1px dashed #e8e0dc", textAlign: "center" }}>
      <Typography color="text.secondary" fontWeight={500}>{message}</Typography>
    </Paper>
  );

  return (
    <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

      {/* page header bar with title and subtitle */}
      <Box sx={{
        borderBottom: "1px solid #e8e0dc",
        backgroundColor: "#fff",
        px: { xs: 3, lg: 6 },
        py: 3,
      }}>
        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
          Dashboard
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Your overview of events in the Waterloo Region.
        </Typography>
      </Box>

      <Box sx={{ px: { xs: 3, lg: 6 }, py: 4 }}>

        {/* verification status banner for students */}
        {userRole === "student" && verificationStatus && (
          <Box sx={{ mb: 4 }}>
            {verificationStatus.status === "pending" && (
              <Alert
                severity="info"
                icon={<WarningIcon />}
                sx={{
                  borderRadius: 2,
                  backgroundColor: "#e3f2fd",
                  color: "info.dark",
                  "& .MuiAlert-icon": { color: "info.main" }
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Verification Pending
                </Typography>
                <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>
                  Your organizer verification request is under review. Check back soon for updates.
                </Typography>
              </Alert>
            )}
            {verificationStatus.status === "rejected" && (
              <Alert
                severity="error"
                icon={<WarningIcon />}
                sx={{
                  borderRadius: 2,
                  backgroundColor: "#ffebee",
                  color: "error.dark",
                  "& .MuiAlert-icon": { color: "error.main" }
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Verification Rejected
                </Typography>
                <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>
                  {verificationStatus.rejection_reason ? `Reason: ${verificationStatus.rejection_reason}` : "You can submit another verification request."}
                </Typography>
                <Button
                  size="small"
                  variant="contained"
                  color="error"
                  sx={{ mt: 1 }}
                  onClick={() => navigate("/request-verification")}
                >
                  Try Again
                </Button>
              </Alert>
            )}
            {!verificationStatus.status && (
              <Alert
                severity="warning"
                icon={<VerifiedUserIcon />}
                sx={{
                  borderRadius: 2,
                  backgroundColor: "#fff3e0",
                  color: "warning.dark",
                  "& .MuiAlert-icon": { color: "warning.main" }
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Ready to Submit Events?
                </Typography>
                <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>
                  Request organizer verification to unlock the ability to submit events to the platform.
                </Typography>
                <Button
                  size="small"
                  variant="contained"
                  color="warning"
                  sx={{ mt: 1 }}
                  onClick={() => navigate("/request-verification")}
                >
                  Request Verification
                </Button>
              </Alert>
            )}
          </Box>
        )}

        {/* stat cards row showing total, upcoming, and university counts */}
        <Box sx={{ display: "flex", gap: 2, mb: 5, flexWrap: "wrap" }}>
          <StatCard icon={<EventIcon />} label="Total Events" value={totalEvents} />
          <StatCard icon={<AccessTimeIcon />} label="Upcoming" value={upcomingCount} />
          <StatCard icon={<SchoolIcon />} label="Universities" value={universities} />
        </Box>

        {/* charts row — line chart for events by month, bar chart for events by region */}
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 3, mb: 5 }}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #e8e0dc" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <TrendingUpIcon sx={{ fontSize: 18, color: "primary.main" }} />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Events by Month</Typography>
            </Box>
            <LineChart
              xAxis={[{ data: monthLabels, scaleType: "point" }]}
              series={[{ data: monthData, color: "#d4756b" }]}
              height={230}
            />
          </Paper>

          <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #e8e0dc" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <LocationOnIcon sx={{ fontSize: 18, color: "primary.main" }} />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Events by Region</Typography>
            </Box>
            <BarChart
              series={[{ data: regionData, label: "Events", color: "#d4756b" }]}
              xAxis={[{ data: regionLabels, scaleType: "band" }]}
              height={230}
            />
          </Paper>
        </Box>

        <Divider sx={{ mb: 5 }} />

        {/* upcoming events grid — shows next 6 events sorted by date */}
        <Box sx={{ mb: 6 }}>
          <SectionHeader title="Upcoming Events" />
          {upcoming.length === 0 ? (
            <EmptyState message="No upcoming events." />
          ) : (
            <Box sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" },
              gap: 2,
            }}>
              {upcoming.map((e) => (
                <EventCard key={e.event_id} event={e} onClick={() => navigate("/event/" + e.event_id)} />
              ))}
            </Box>
          )}
        </Box>

        <Divider sx={{ mb: 5 }} />

        {/* recently added grid — shows 6 events with the highest event_ids */}
        <Box>
          <SectionHeader title="Recently Added" />
          {recentlyAdded.length === 0 ? (
            <EmptyState message="No events found." />
          ) : (
            <Box sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" },
              gap: 2,
            }}>
              {recentlyAdded.map((e) => (
                <EventCard key={e.event_id} event={e} onClick={() => navigate("/event/" + e.event_id)} />
              ))}
            </Box>
          )}
        </Box>

      </Box>
    </Box>
  );
}

export default Dashboard;