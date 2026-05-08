// import necessary modules
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Typography, Box, Paper, Chip, IconButton, Tooltip } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import TodayIcon from "@mui/icons-material/Today";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";

// map university names to their brand accent colours (matches EventFeed and Dashboard)
const uniColor = { UW: "#f0c040", Laurier: "#6b4fa8", Conestoga: "#2a6898" };

// converts a raw ISO date string or plain date into a clean YYYY-MM-DD string
// we split on "T" to remove the time part because keeping it causes timezone issues
// for example "2026-03-10T00:00:00.000Z" becomes "2026-03-10"
const toYmd = (raw) => {
    if (!raw) return null;
    return String(raw).split("T")[0].substring(0, 10);
};

// converts a raw time string like "17:30:00" into a readable format like "5:30 PM"
// returns null if no time is provided so callers can conditionally render it
const formatTime = (time) => {
    if (!time) return null;
    // split into hours and minutes, ignoring seconds
    const [h, m] = time.split(":");
    const date = new Date();
    // set on a throwaway Date object so we can use toLocaleTimeString
    date.setHours(+h, +m);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

// full month names used in the calendar header label
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// short day-of-week labels for the 7 column headers across the top of the grid
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// calendar page component — shows all events laid out in a monthly grid
// clicking a day opens a detail panel on the right showing that day's events
// clicking an event in the detail panel navigates to the events page and pre-fills the search
function Calendar() {
    // events fetched from the api
    const [events, setEvents] = useState([]);
    // which year and month the calendar is currently showing
    const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
    const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
    // the YYYY-MM-DD string of the currently selected day, or null if no day is selected
    const [selectedDay, setSelectedDay] = useState(null);
    const navigate = useNavigate();

    // fetch all events from the api once on mount
    // no filters are applied — we want every event so they can appear on the calendar
    useEffect(() => {
        fetch("/api/events")
            .then((res) => res.json())
            // guard against the api returning a non-array (e.g. an error object)
            .then((data) => setEvents(Array.isArray(data) ? data : []))
            .catch((err) => console.error(err));
    }, []);

    // group events by date so each calendar cell can easily find its events
    // the key is a YYYY-MM-DD string and the value is an array of events on that day
    const eventsByDate = {};
    events.forEach((event) => {
        const ymd = toYmd(event.event_date);
        // skip events with no date — they can't be placed on the calendar
        if (!ymd) return;
        if (!eventsByDate[ymd]) eventsByDate[ymd] = [];
        eventsByDate[ymd].push(event);

        // handle multi-day events like UW Hackathon Weekend
        // we want the event pill to show up on every day between the start and end date
        if (event.end_date) {
            const endYmd = toYmd(event.end_date);
            if (endYmd && endYmd !== ymd) {
                // use a Date object as a cursor and step through each day until we reach the end date
                const cursor = new Date(ymd);
                const end = new Date(endYmd);
                cursor.setDate(cursor.getDate() + 1); // start from the day after the start date
                while (cursor <= end) {
                    const key = cursor.toISOString().split("T")[0];
                    if (!eventsByDate[key]) eventsByDate[key] = [];
                    // mark these as continuations so we can style them differently (dimmed with a ↳ prefix)
                    eventsByDate[key].push({ ...event, _continuation: true });
                    cursor.setDate(cursor.getDate() + 1); // move to the next day
                }
            }
        }
    });

    // go back one month — wraps from January (0) to December (11) of the previous year
    const handlePrevMonth = () => {
        if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(y => y - 1); }
        else setCurrentMonth(m => m - 1);
        // clear the selected day so the detail panel doesn't show stale data
        setSelectedDay(null);
    };

    // go forward one month — wraps from December (11) to January (0) of the next year
    const handleNextMonth = () => {
        if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(y => y + 1); }
        else setCurrentMonth(m => m + 1);
        setSelectedDay(null);
    };

    // jump back to today's month and year, and clear any selected day
    const handleToday = () => {
        setCurrentYear(new Date().getFullYear());
        setCurrentMonth(new Date().getMonth());
        setSelectedDay(null);
    };

    // calculate layout values needed to build the cell grid
    // firstDayOfMonth is 0–6 (Sun–Sat) — determines how many blank leading cells we need
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    // total days in the current month (28–31)
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    // total days in the previous month — used to fill leading blank cells with real dates
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    // round up to the nearest multiple of 7 so every row in the grid is complete
    // for example if we need 33 cells, we round up to 35 (5 full rows)
    const totalCells = Math.ceil((firstDayOfMonth + daysInMonth) / 7) * 7;

    // build the array of cells that will fill the calendar grid
    // each cell has a day number, a YYYY-MM-DD date string, and a flag for whether it's in the current month
    // cells before and after the current month are filled with real dates from the adjacent months (greyed out)
    const cells = [];
    for (let i = 0; i < totalCells; i++) {
        if (i < firstDayOfMonth) {
            // leading cells filled with days from the previous month (rendered greyed out)
            const day = daysInPrevMonth - firstDayOfMonth + i + 1;
            const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
            const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
            const ymd = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            cells.push({ day, ymd, isCurrentMonth: false });

        } else if (i < firstDayOfMonth + daysInMonth) {
            // cells belonging to the current month
            const day = i - firstDayOfMonth + 1;
            const ymd = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            cells.push({ day, ymd, isCurrentMonth: true });

        } else {
            // trailing cells filled with days from the next month (rendered greyed out)
            const day = i - firstDayOfMonth - daysInMonth + 1;
            const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
            const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
            const ymd = `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            cells.push({ day, ymd, isCurrentMonth: false });
        }
    }

    // today's YYYY-MM-DD string used to highlight the current day with a filled circle
    const todayYmd = toYmd(new Date().toISOString());

    // events to display in the right-hand detail panel for the currently selected day
    // falls back to an empty array when no day is selected
    const selectedDayEvents = selectedDay ? (eventsByDate[selectedDay] || []) : [];

    return (
        <Box sx={{ backgroundColor: "#f7f4f2", minHeight: "100vh" }}>

            {/* page header — contains the calendar icon + title, month nav controls, and event count */}
            <Box sx={{
                borderBottom: "1px solid #e8e0dc",
                backgroundColor: "#fff",
                px: { xs: 3, lg: 6 },
                py: 2,
                display: "flex",
                alignItems: "center",
                gap: 2,
                flexWrap: "wrap",
                justifyContent: "space-between",
            }}>
                {/* left side: calendar icon and page title */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <CalendarMonthIcon sx={{ color: "primary.main", fontSize: 24 }} />
                    <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
                        Calendar
                    </Typography>
                </Box>

                {/* centre: today shortcut, previous arrow, current month/year label, next arrow */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    {/* today button jumps back to the current month without navigating to a new page */}
                    <Tooltip title="Today">
                        <IconButton size="small" onClick={handleToday} sx={{ border: "1px solid #e8e0dc", borderRadius: 2 }}>
                            <TodayIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                    </Tooltip>
                    <IconButton size="small" onClick={handlePrevMonth} sx={{ border: "1px solid #e8e0dc", borderRadius: 2 }}>
                        <ChevronLeftIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                    {/* fixed-width so the layout doesn't shift as the month name length changes */}
                    <Typography sx={{ fontWeight: 700, fontSize: "1rem", minWidth: 160, textAlign: "center", letterSpacing: "-0.01em" }}>
                        {months[currentMonth]} {currentYear}
                    </Typography>
                    <IconButton size="small" onClick={handleNextMonth} sx={{ border: "1px solid #e8e0dc", borderRadius: 2 }}>
                        <ChevronRightIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Box>

                {/* right side: total non-continuation events in the currently displayed month */}
                <Typography variant="body2" color="text.secondary">
                    {Object.entries(eventsByDate)
                        // only include dates that belong to the current year-month
                        .filter(([ymd]) => ymd.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`))
                        // sum up event counts, excluding continuation copies of multi-day events
                        .reduce((sum, [, evts]) => sum + evts.filter(e => !e._continuation).length, 0)
                    } events this month
                </Typography>
            </Box>

            {/* main layout: calendar grid on the left, selected-day detail panel on the right */}
            <Box sx={{ display: "flex", px: { xs: 2, lg: 5 }, py: 3, gap: 3, alignItems: "flex-start" }}>

                {/* calendar grid — takes up all remaining width */}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Paper elevation={0} sx={{ border: "1px solid #e8e0dc", borderRadius: 3, overflow: "hidden" }}>

                        {/* day-of-week header row (Sun through Sat) */}
                        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: "1px solid #e8e0dc" }}>
                            {days.map((label) => (
                                <Box key={label} sx={{ py: 1.25, textAlign: "center" }}>
                                    <Typography variant="caption" sx={{ fontWeight: 700, fontSize: "0.72rem", color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                        {label}
                                    </Typography>
                                </Box>
                            ))}
                        </Box>

                        {/* day cells grid — one box per calendar position */}
                        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
                            {cells.map((cell, idx) => {
                                // look up any events on this cell's date using the grouped object we built above
                                const cellEvents = eventsByDate[cell.ymd] || [];
                                const isToday = cell.ymd === todayYmd;
                                const isSelected = cell.ymd === selectedDay;
                                // only cells with events get pointer cursor and hover highlight
                                const hasEvents = cellEvents.length > 0;

                                return (
                                    <Box
                                        key={idx}
                                        // toggle selection: clicking the same day again deselects it
                                        onClick={() => setSelectedDay(cell.ymd === selectedDay ? null : cell.ymd)}
                                        sx={{
                                            minHeight: 90,
                                            p: 1,
                                            // draw right border except on the last cell in each row
                                            borderRight: (idx + 1) % 7 !== 0 ? "1px solid #e8e0dc" : "none",
                                            // draw bottom border except on the last row
                                            borderBottom: idx < totalCells - 7 ? "1px solid #e8e0dc" : "none",
                                            // selected day gets the warm pink tint, today gets a lighter version
                                            backgroundColor: isSelected ? "#fdf0ee" : isToday ? "#fff8f7" : "#fff",
                                            cursor: hasEvents ? "pointer" : "default",
                                            transition: "background-color 0.15s",
                                            "&:hover": hasEvents ? { backgroundColor: "#fdf0ee" } : {},
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: 0.4,
                                        }}
                                    >
                                        {/* day number in the top-right corner */}
                                        {/* today's number gets a filled primary-colour circle behind it */}
                                        <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 0.25 }}>
                                            <Box sx={{
                                                width: 24, height: 24,
                                                borderRadius: "50%",
                                                // only today gets the filled circle background
                                                backgroundColor: isToday ? "primary.main" : "transparent",
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                            }}>
                                                <Typography sx={{
                                                    fontSize: "0.78rem",
                                                    // today is bold white, current month is medium, overflow days are dimmed
                                                    fontWeight: isToday ? 700 : cell.isCurrentMonth ? 500 : 400,
                                                    color: isToday ? "#fff" : cell.isCurrentMonth ? "text.primary" : "text.disabled",
                                                    lineHeight: 1,
                                                }}>
                                                    {cell.day}
                                                </Typography>
                                            </Box>
                                        </Box>

                                        {/* event pills — only the first 2 are shown to avoid overflow */}
                                        {cellEvents.slice(0, 2).map((event, eIdx) => {
                                            const uniKey = event.university?.trim();
                                            // use the university's brand colour or a neutral grey for external events
                                            const color = uniColor[uniKey] || "#b0a49f";
                                            return (
                                                <Box key={eIdx} sx={{
                                                    // tinted background using the uni colour at low opacity
                                                    backgroundColor: color + "22",
                                                    // left border stripe in the full uni colour
                                                    borderLeft: `3px solid ${color}`,
                                                    borderRadius: "0 4px 4px 0",
                                                    px: 0.75,
                                                    py: 0.2,
                                                    overflow: "hidden",
                                                }}>
                                                    <Typography sx={{
                                                        fontSize: "0.68rem",
                                                        fontWeight: 600,
                                                        color: "text.primary",
                                                        whiteSpace: "nowrap",
                                                        overflow: "hidden",
                                                        textOverflow: "ellipsis",
                                                        // continuation copies are dimmed to 60% opacity to de-emphasise them
                                                        opacity: event._continuation ? 0.6 : 1,
                                                    }}>
                                                        {/* continuation pills get a ↳ arrow prefix to show they carry over */}
                                                        {event._continuation ? "↳ " : ""}{event.title}
                                                    </Typography>
                                                </Box>
                                            );
                                        })}
                                        {/* when there are more than 2 events, show how many are hidden */}
                                        {cellEvents.length > 2 && (
                                            <Typography sx={{ fontSize: "0.65rem", color: "text.secondary", fontWeight: 600, pl: 0.5 }}>
                                                +{cellEvents.length - 2} more
                                            </Typography>
                                        )}
                                    </Box>
                                );
                            })}
                        </Box>
                    </Paper>
                </Box>

                {/* right-hand detail panel — sticky so it stays in view while scrolling */}
                {/* hidden on mobile (xs), visible from md breakpoint up */}
                <Box sx={{ width: 280, flexShrink: 0, position: "sticky", top: 80, display: { xs: "none", md: "block" } }}>
                    {selectedDay ? (
                        // detail panel shown when a day is selected
                        <Paper elevation={0} sx={{ border: "1px solid #e8e0dc", borderRadius: 3, overflow: "hidden" }}>
                            {/* header shows the full weekday name, date, and event count */}
                            <Box sx={{ px: 2.5, py: 2, borderBottom: "1px solid #e8e0dc", backgroundColor: "#fdf0ee" }}>
                                {/* weekday label e.g. "SATURDAY" */}
                                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "text.secondary", fontSize: "0.68rem" }}>
                                    {/* we add T00:00:00 to the date string so JavaScript parses it as local time */}
                                {/* without it, "2026-03-28" gets parsed as UTC midnight which can shift the day back by one */}
                                    {new Date(selectedDay + "T00:00:00").toLocaleDateString("en-US", { weekday: "long" })}
                                </Typography>
                                {/* large date number e.g. "March 28" */}
                                <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1, mt: 0.25 }}>
                                    {new Date(selectedDay + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" })}
                                </Typography>
                                {/* event count — excludes continuation copies so multi-day events aren't double counted */}
                                <Typography variant="caption" color="text.secondary">
                                    {selectedDayEvents.filter(e => !e._continuation).length} event{selectedDayEvents.filter(e => !e._continuation).length !== 1 ? "s" : ""}
                                </Typography>
                            </Box>

                            {/* scrollable list of events for the selected day */}
                            <Box sx={{ maxHeight: 500, overflowY: "auto" }}>
                                {selectedDayEvents.length === 0 ? (
                                    // this case shouldn't normally appear since we only open the panel for days with events
                                    <Box sx={{ p: 3, textAlign: "center" }}>
                                        <Typography variant="body2" color="text.disabled">No events on this day.</Typography>
                                    </Box>
                                ) : (
                                    selectedDayEvents.map((event, idx) => {
                                        const uniKey = event.university?.trim();
                                        // fall back to a neutral colour for events without a university
                                        const accentColor = uniColor[uniKey] || "#b0a49f";
                                        return (
                                            <Box
                                                key={idx}
                                                // clicking an event navigates to /events and passes the title as a search query
                                                // EventFeed reads location.state.searchQuery on mount and pre-fills the search bar
                                                onClick={() => navigate("/events", { state: { searchQuery: event.title } })}
                                                sx={{
                                                    px: 2.5, py: 1.75,
                                                    // draw a divider between event rows but not after the last one
                                                    borderBottom: idx < selectedDayEvents.length - 1 ? "1px solid #e8e0dc" : "none",
                                                    // left accent stripe in the university's brand colour
                                                    borderLeft: `4px solid ${accentColor}`,
                                                    cursor: "pointer",
                                                    transition: "background-color 0.15s",
                                                    "&:hover": { backgroundColor: "#faf7f5" },
                                                }}
                                            >
                                                {/* university chip — only shown if the event has a university */}
                                                {uniKey && (
                                                    <Chip label={uniKey} size="small" sx={{
                                                        fontSize: "0.6rem", fontWeight: 700, mb: 0.5,
                                                        backgroundColor: accentColor + "30",
                                                        color: "text.primary", height: 18,
                                                    }} />
                                                )}
                                                {/* event title */}
                                                <Typography sx={{ fontWeight: 700, fontSize: "0.85rem", lineHeight: 1.3, mb: 0.5 }}>
                                                    {event.title}
                                                </Typography>
                                                {/* start and end time — only rendered if the event has a time */}
                                                {event.event_time && (
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.75rem" }}>
                                                        {formatTime(event.event_time)}{event.end_time ? ` – ${formatTime(event.end_time)}` : ""}
                                                    </Typography>
                                                )}
                                                {/* location — only rendered if one is provided, truncated with ellipsis if too long */}
                                                {event.location && (
                                                    <Typography variant="caption" color="text.disabled" sx={{ fontSize: "0.70rem", display: "block", mt: 0.25 }} noWrap>
                                                        {event.location}
                                                    </Typography>
                                                )}
                                            </Box>
                                        );
                                    })
                                )}
                            </Box>
                        </Paper>
                    ) : (
                        // placeholder panel shown before any day is selected
                        <Paper elevation={0} sx={{ border: "1px dashed #e8e0dc", borderRadius: 3, p: 4, textAlign: "center" }}>
                            <CalendarMonthIcon sx={{ fontSize: 32, color: "text.disabled", mb: 1 }} />
                            <Typography variant="body2" color="text.disabled" fontWeight={500}>
                                Click a day to see its events
                            </Typography>
                        </Paper>
                    )}
                </Box>
            </Box>
        </Box>
    );
}

export default Calendar;