[![Open in Codespaces](https://classroom.github.com/assets/launch-codespace-2972f46106e565e64193e422d61a12cf1da4916b45550586e14ef0a7c637dd04.svg)](https://classroom.github.com/open-in-codespaces?assignment_repo_id=22144611)
# MSE 342 - WR Pulse

## Overview

WR Pulse helps University of Waterloo, Wilfrid Laurier, and Conestoga students discover 
local events (Example: concerts, festivals, networking opportunities, etc,), all in one place. 
Instead of hunting across social media, posters, and multiple websites, students can find 
and register for events that match their interests and schedule.

The MySQL DB is currently populated with sample input data.

---

## Features

- **Account Creation** — Register securely using Firebase Authentication
- **Login** — Sign in to access your personalized experience via Firebase Authentication
- **Event Details** — View full details about any event
- **Unified Event Feed** — Browse events from multiple universities in one place
- **Filter by Campus or Region** — Narrow down events to what's nearby
- **Keyword Search** — Quickly find events by searching for relevant terms
- **Sort by Date** — Find events happening when you're available
- **Event Dates & Times** — Clearly displayed so you can plan your schedule
- **Event Locations** — See exactly where each event is taking place

---

## Tech Stack

### Frontend
- React (Create React App)
- Material UI
- React Router
- Firebase Authentication

### Backend
- Node.js
- Express
- MySQL

### Testing
- Jest (server + client)
- Supertest (API testing)
- Cypress (end-to-end testing)

---

## Installation & Setup

### Install Dependencies

### Jest Unit Tests
From the root folder:

bash:
npm install

cd client
npm install
cd ..

npm test

### Cypress E2E Testing
yarn dev

DB Login:
echo "${STUDENT}"
eval `ssh-agent`
ssh-add - <<< "${STUDENT}"
ssh -o ServerAliveInterval=30 -L 3306:localhost:3306 mperera@mse-msci-245.uwaterloo.ca

bash:
npm run cypress:run

## Academic Integrity
We disclose that AI tools were used in the development phase. AI was used to assist with:

1. Reviewing and debugging Jest test code.
2. Commenting and explaining code behaviour.
3. Assisting with debugging E2E tests.
4. Used to help recreate the PrivateRoute.js file as it wasn't working and I was unsure on what to do. It provided a shortened snippet of code and fixed bugs. Also, it aided us on the client/src/components/App/index.js file when merging the past code with the Firebase_authentication_tutorial code to ensure functionality was unimpacted and properly carried-over.
5. Helped set up the following regex expression to catch invalid email addresses: const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); in the SignupLoginPage.js file.
6. Used AI tools to aid with const formatDate (Lines 13-19), const formatTime (Lines 22-31), Line 93, Line 131 (dependency array), Line 172, and Line 174 in Dashboard.js because I couldn't debug the formatting errors and was running into constant problems.
7. Helped with installing the correct "@mui/x-charts" and "@mui/icons-material" version as it was causing issues with the firebase files when installing wrong versions.
8. Was used for " "&:hover": " in the EventCard function in Dashboard.js because I couldn't find it's implementation on MUI.
9. Used for Lines 8/9 in Dashboard.test.js because tests weren't passing due to the 2 MUI packages, so it suggested to pass it as a mock.
10. UI layout & MUI theming was provided by Claude, including grid/sidebar restructuring and component styling. However, all application logic, API integration, and feature implementation was written by the development team.
- The theme.js components (global button, chip, input border-radius, and color palette tokens via components key).
- Conversion from a single-column list layout to a 3-column card grid with a sticky sidebar filter panel
- uniColor map + dynamic backgroundColor, the hover lift animation (transform: translateY(-2px) + transition), and the card flex column layout that makes all cards equal height in a grid row.
11. localStorage for temporary storage of registered and unregistered event values.
12. mailto for share via email functions (searched up how to send email)
13. cypress/e2e/eventfeed-filters.cy.js: Used AI to help debug the category dropdown test when the selector was not targeting the correct field. It suggested using the second combobox on the page after I explained how the filters were laid out. The overall test structure, mock event data, and the actual filter test cases were written by me.
14. cypress/e2e/auth.cy.js: Used AI to help catch a problem in my logout/navigation test, where I had been manually visiting another page instead of actually checking what the button click did. AI helped point out why that made the test invalid. I then fixed the flow myself and wrote the rest of the auth test cases.
15. cypress/e2e/dashboard.cy.js and cypress/e2e/bookmarks.cy.js: Used AI to review my Cypress intercept setup and confirm the mocked API patterns made sense for the dashboard and bookmarks pages. It also helped identify that the bookmarks page depends on user state, which affects what gets rendered in tests. The actual test scenarios and assertions were written by me.
16. Cypress test cleanup and reliability: Used AI to review a few Cypress assertions that were too weak or too dependent on page structure, and to suggest more stable alternatives. I decided which changes to keep and finalized the test structure myself.
17. Used AI to help diagnose why the Today and This Week filters in EventFeed.js were not working correctly. The issue was caused by MySQL returning date values as ISO timestamp strings instead of plain YYYY-MM-DD strings, which made the original comparison logic fail. AI helped identify the mismatch and suggested the helper/function updates used to strip the timestamp portion before comparing dates. The overall filter feature, including the button layout, date logic, and integration into the event feed, was implemented by me.
18. Used AI to help identify that the GET /api/events and POST /api/events/search routes were not returning tags, because the necessary joins to the event_tags and tags tables were missing. AI helped generate the corrected SQL using LEFT JOIN and GROUP_CONCAT so tags would be included in the API response. The category filter feature, dropdown UI, fallback tags for demo reliability, and the overall implementation were done by me.
19. Used to support the implementation of the calendar view feature, specifically for the multi-day event spanning logic, the date grouping structure, and the grid layout calculations.
20. Debugged some endpoints in the server.js file as certain SQL lines were missing and not thought of to incorporate. Also helped debug errors in the ReportedEvents.js file, especially iforn handleApproveReport and handleDeleteEvent.
21. Helped with the endpoint creation for deleting student accounts (DELETE /api/users)
22. Helped with the endpoint creation for the pending events APIs
23. Helped/Debugged in the PendingEventsModeration.js, ReportedEvents.js, and OrganizerVerificationRequest.js file
24. Helped establish verification redirection/ui through student login
25. Debugged why Admin login stopped working (database default role was student instead of admin)
26. Aided with "const fmt" in calendar.cy.js
27. Debugged outputting the actual day the student makes a verification request 