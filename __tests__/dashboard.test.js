import React from "react";
import '@testing-library/jest-dom';
import 'whatwg-fetch';
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "../client/src/components/App/Dashboard";


// mock MUI charts to avoid ES module issues in Jest
jest.mock('@mui/x-charts/BarChart', () => ({ BarChart: () => null }));
jest.mock('@mui/x-charts/LineChart', () => ({ LineChart: () => null }));

// helper to wrap Dashboard in a router since it uses useNavigate
const renderDashboard = () =>
  render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  );

// test suite for Dashboard component
describe("Dashboard component", () => {

    // mock fetch before each test so we don't use the real backend
    beforeEach(() => {
        global.fetch = jest.fn();
    });

    // reset mocks after each test to avoid interference between tests
    afterEach(() => {
        jest.resetAllMocks();
    });

    // test 1: loading spinner shows while data is being fetched
    test("shows loading spinner while fetching events", () => {

        // fetch returns a promise that never resolves so the loading state stays true
        global.fetch.mockReturnValue(new Promise(() => {}));

        // render the Dashboard component
        renderDashboard();
        
        // assert that the loading spinner is in the document
        expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    // test 2: dashboard title and subtitle render after data loads
    test("renders dashboard title and subtitle after fetch", async () => {

        // mock fetch to return an empty array of events
        global.fetch.mockResolvedValue({ json: async () => [] });

        // render the Dashboard component
        renderDashboard();

        // wait for the title and subtitle to appear in the document
        await waitFor(() => {

            // assert that the title and subtitle are rendered 
            expect(screen.getByText("Dashboard")).toBeInTheDocument();
            expect(screen.getByText("Your overview of events in the Waterloo Region.")).toBeInTheDocument();
        });
    });

    // test 3: stat cards show correct counts based on fetched events
    test("displays correct total events and upcoming count", async () => {

        // mock fetch to return one future event and one past event
        const mockEvents = [
            { event_id: 1, title: "Future Event", event_date: "2099-01-01T00:00:00.000Z", university: "UW", region: "Waterloo" },
            { event_id: 2, title: "Past Event",   event_date: "2000-01-01T00:00:00.000Z", university: "Laurier", region: "Kitchener" },
        ];
        // mock the fetch call to return our mock events
        global.fetch.mockResolvedValue({ json: async () => mockEvents });

        // render the Dashboard component
        renderDashboard();
        
        // wait for the stat cards to update with the fetched data and assert that they show the correct counts
        await waitFor(() => {
            expect(screen.getByText("Total Events")).toBeInTheDocument();
            expect(screen.getByText("Upcoming")).toBeInTheDocument();
            expect(screen.getByText("1")).toBeInTheDocument();
        });
    });

    // test 4: upcoming events section renders event titles
    test("renders upcoming event titles in the upcoming section", async () => {

        // mock fetch to return two future events
        const mockEvents = [
            { event_id: 1, title: "Laurier Business Networking Night", event_date: "2099-03-14T00:00:00.000Z", event_time: "17:30:00", end_time: "20:30:00", location: "Lazaridis Hall", university: "Laurier", region: "Waterloo" },
            { event_id: 2, title: "Conestoga Tech Expo", event_date: "2099-03-17T00:00:00.000Z", event_time: "11:00:00", end_time: "14:00:00", location: "Conestoga Waterloo Campus", university: "Conestoga", region: "Waterloo" },
        ];
        // mock the fetch call to return our mock events
        global.fetch.mockResolvedValue({ json: async () => mockEvents });

        // render the Dashboard component
        renderDashboard();

        // wait for the upcoming events to render and assert that the event titles are in the document
        await waitFor(() => {
            expect(screen.getAllByText("Laurier Business Networking Night").length).toBeGreaterThan(0);
            expect(screen.getAllByText("Conestoga Tech Expo").length).toBeGreaterThan(0);
        });
    });

    // test 5: shows "no upcoming events" message when all events are in the past
    test("shows no upcoming events message when all events are past", async () => {

        // mock fetch to return only past events
        const mockEvents = [
            { event_id: 1, title: "Old Event", event_date: "2000-01-01T00:00:00.000Z", university: "UW", region: "Waterloo" },
        ];
        // mock the fetch call to return our mock events
        global.fetch.mockResolvedValue({ json: async () => mockEvents });
        
        // render the Dashboard component
        renderDashboard();

        // wait for the "no upcoming events" message to appear in the document
        await waitFor(() => {
            expect(screen.getByText("No upcoming events.")).toBeInTheDocument();
        });
    });
});

