import React from "react";
import "@testing-library/jest-dom";
import "whatwg-fetch";
import { jest } from "@jest/globals";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import MyEvents from "../client/src/components/App/MyEvents";
import { FirebaseContext } from "../client/src/components/Firebase";

const renderMyEvents = () => {
    const firebaseMock = {
        auth: {
            currentUser: {
                email: "organizer@test.com"
            }
        }
    };

    return render(
        <FirebaseContext.Provider value={firebaseMock}>
            <MyEvents />
        </FirebaseContext.Provider>
    );
};

describe("MyEvents organizer actions", () => {
    beforeEach(() => {
        global.fetch = jest.fn();
        window.alert = jest.fn();
    });

    afterEach(() => {
        jest.resetAllMocks();
    });

    // test 1: loading spinner shows while events are being fetched
    test("shows loading spinner while fetching my events", () => {
        global.fetch.mockReturnValue(new Promise(() => {}));

        renderMyEvents();

        expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    // test 2: renders empty state when organizer has no events
    test("shows empty state when organizer has no events", async () => {
        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => []
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("No events yet")).toBeInTheDocument();
            expect(
                screen.getByText("You have not submitted any events yet. Create your first event to get started.")
            ).toBeInTheDocument();
        });
    });

    // test 3: renders approved and pending events with status chips
    test("renders organizer events with approved and pending statuses", async () => {
        const mockEvents = [
            {
                id: 1,
                status: "approved",
                title: "Approved Event",
                organizer_name: "Test Organizer",
                description: "Approved event description",
                event_date: "2099-04-10",
                event_time: "10:00:00",
                end_date: "2099-04-10",
                end_time: "12:00:00",
                location: "RCH 101",
                university: "UW",
                region: "Waterloo",
                capacity: 50,
                tags: "Tech, Career"
            },
            {
                id: 2,
                status: "pending",
                title: "Pending Event",
                organizer_name: "Test Organizer",
                description: "Pending event description",
                event_date: "2099-04-12",
                event_time: "15:00:00",
                end_date: null,
                end_time: null,
                location: "SCH 202",
                university: "Laurier",
                region: "Waterloo",
                capacity: 30,
                tags: "Workshop"
            }
        ];

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockEvents
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Approved Event")).toBeInTheDocument();
            expect(screen.getByText("Pending Event")).toBeInTheDocument();
            expect(screen.getByText("Approved")).toBeInTheDocument();
            expect(screen.getByText("Pending Approval")).toBeInTheDocument();
            expect(screen.getByText("Capacity: 50")).toBeInTheDocument();
            expect(screen.getByText("Capacity: 30")).toBeInTheDocument();
        });
    });

    // test 4: opens edit dialog when Edit button is clicked
    test("opens edit dialog for an organizer event", async () => {
        const mockEvents = [
            {
                id: 1,
                status: "pending",
                title: "Edit Me",
                organizer_name: "Test Organizer",
                description: "Original description",
                event_date: "2099-05-01",
                event_time: "09:00:00",
                end_date: "2099-05-01",
                end_time: "10:00:00",
                location: "MC 4040",
                university: "UW",
                region: "Waterloo",
                capacity: 20,
                tag_ids: "1,2"
            }
        ];

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockEvents
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Edit Me")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        expect(screen.getByText("Edit Event")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Edit Me")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Original description")).toBeInTheDocument();
        expect(screen.getByDisplayValue("MC 4040")).toBeInTheDocument();
    });

    // test 5: blocks edit save when required fields are missing
    test("shows validation error when required edit fields are missing", async () => {
        const mockEvents = [
            {
                id: 1,
                status: "pending",
                title: "Missing Fields Event",
                organizer_name: "Test Organizer",
                description: "Description",
                event_date: "2099-05-02",
                event_time: "11:00:00",
                end_date: null,
                end_time: null,
                location: "ECH 101",
                university: "UW",
                region: "Waterloo",
                capacity: 10
            }
        ];

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockEvents
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Missing Fields Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        const titleInput = screen.getByDisplayValue("Missing Fields Event");
        fireEvent.change(titleInput, { target: { value: "" } });

        fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

        expect(window.alert).toHaveBeenCalledWith("Please fill in all required fields.");
    });

    // test 6: blocks edit save when capacity is negative
    test("shows validation error when capacity is negative", async () => {
        const mockEvents = [
            {
                id: 1,
                status: "pending",
                title: "Capacity Event",
                organizer_name: "Test Organizer",
                description: "Description",
                event_date: "2099-05-03",
                event_time: "11:00:00",
                end_date: null,
                end_time: null,
                location: "DC 1351",
                university: "UW",
                region: "Waterloo",
                capacity: 10
            }
        ];

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockEvents
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Capacity Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        fireEvent.change(screen.getByDisplayValue("10"), { target: { value: "-5" } });
        fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

        expect(window.alert).toHaveBeenCalledWith("Capacity cannot be negative.");
    });

    // test 7: blocks edit save when end date/time is before start date/time
    test("shows validation error when end date time is before start date time", async () => {
        const mockEvents = [
            {
                id: 1,
                status: "pending",
                title: "Time Validation Event",
                organizer_name: "Test Organizer",
                description: "Description",
                event_date: "2099-05-04",
                event_time: "15:00:00",
                end_date: "2099-05-04",
                end_time: "16:00:00",
                location: "DWE 1501",
                university: "UW",
                region: "Waterloo",
                capacity: 15
            }
        ];

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockEvents
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Time Validation Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        fireEvent.change(screen.getByLabelText("End Time"), { target: { value: "14:00" } });
        fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

        expect(window.alert).toHaveBeenCalledWith("End date/time must be after start date/time.");
    });

    // test 8: saves edits for a pending event using the pending update endpoint
    test("saves edits for a pending event and refreshes the event list", async () => {
        const initialEvents = [
            {
                id: 1,
                status: "pending",
                title: "Pending Edit Event",
                organizer_name: "Test Organizer",
                description: "Before edit",
                event_date: "2099-05-05",
                event_time: "13:00:00",
                end_date: null,
                end_time: null,
                location: "E7 1st Floor",
                university: "UW",
                region: "Waterloo",
                capacity: 25
            }
        ];

        const refreshedEvents = [
            {
                id: 1,
                status: "pending",
                title: "Pending Edit Event Updated",
                organizer_name: "Test Organizer",
                description: "After edit",
                event_date: "2099-05-05",
                event_time: "13:00:00",
                end_date: null,
                end_time: null,
                location: "E7 1st Floor",
                university: "UW",
                region: "Waterloo",
                capacity: 25
            }
        ];

        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => initialEvents
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ message: "Pending event updated successfully" })
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => refreshedEvents
            });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Pending Edit Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        fireEvent.change(screen.getByDisplayValue("Pending Edit Event"), {
            target: { value: "Pending Edit Event Updated" }
        });
        fireEvent.change(screen.getByDisplayValue("Before edit"), {
            target: { value: "After edit" }
        });

        fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalledWith(
                "/api/my-events/pending/1",
                expect.objectContaining({
                    method: "PUT"
                })
            );
            expect(window.alert).toHaveBeenCalledWith("Event updated successfully.");
        });
    });

    // test 9: saves edits for an approved event and sends it back for approval
    test("saves edits for an approved event and sends it back for approval", async () => {
        const initialEvents = [
            {
                id: 4,
                status: "approved",
                title: "Approved Edit Event",
                organizer_name: "Test Organizer",
                description: "Approved before edit",
                event_date: "2099-05-06",
                event_time: "14:00:00",
                end_date: null,
                end_time: null,
                location: "QNC 1501",
                university: "UW",
                region: "Waterloo",
                capacity: 40
            }
        ];

        const refreshedEvents = [
            {
                id: 9,
                status: "pending",
                title: "Approved Edit Event Updated",
                organizer_name: "Test Organizer",
                description: "Approved after edit",
                event_date: "2099-05-06",
                event_time: "14:00:00",
                end_date: null,
                end_time: null,
                location: "QNC 1501",
                university: "UW",
                region: "Waterloo",
                capacity: 40
            }
        ];

        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => initialEvents
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ message: "Approved event edited and sent back for review" })
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => refreshedEvents
            });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Approved Edit Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        fireEvent.change(screen.getByDisplayValue("Approved Edit Event"), {
            target: { value: "Approved Edit Event Updated" }
        });
        fireEvent.change(screen.getByDisplayValue("Approved before edit"), {
            target: { value: "Approved after edit" }
        });

        fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalledWith(
                "/api/my-events/approved/4",
                expect.objectContaining({
                    method: "PUT"
                })
            );
            expect(window.alert).toHaveBeenCalledWith("Event updated and sent back for approval.");
        });
    });

    // test 10: opens delete confirmation dialog
    test("opens delete confirmation dialog when delete event is clicked", async () => {
        const mockEvents = [
            {
                id: 3,
                status: "pending",
                title: "Delete Me",
                organizer_name: "Test Organizer",
                description: "Delete description",
                event_date: "2099-05-07",
                event_time: "17:00:00",
                end_date: null,
                end_time: null,
                location: "CPH 3607",
                university: "UW",
                region: "Waterloo",
                capacity: 10
            }
        ];

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockEvents
        });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Delete Me")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Delete Event" }));
        
        expect(screen.getByText(/Are you sure you want to delete "Delete Me"\?/)).toBeInTheDocument();
    });

    // test 11: deletes a pending event through the pending delete endpoint
    test("deletes a pending event after confirmation", async () => {
        const mockEvents = [
            {
                id: 5,
                status: "pending",
                title: "Pending Delete Event",
                organizer_name: "Test Organizer",
                description: "Delete description",
                event_date: "2099-05-08",
                event_time: "18:00:00",
                end_date: null,
                end_time: null,
                location: "SLC Black and Gold Room",
                university: "UW",
                region: "Waterloo",
                capacity: 20
            }
        ];

        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => mockEvents
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ message: "Pending event deleted" })
            });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Pending Delete Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Delete Event" }));
        fireEvent.click(screen.getByRole("button", { name: "Delete" }));

        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalledWith(
                "/api/my-events/pending/5",
                expect.objectContaining({
                    method: "DELETE"
                })
            );
            expect(window.alert).toHaveBeenCalledWith("Event deleted successfully.");
        });
    });

    // test 12: deletes an approved event through the approved delete endpoint
    test("deletes an approved event after confirmation", async () => {
        const mockEvents = [
            {
                id: 6,
                status: "approved",
                title: "Approved Delete Event",
                organizer_name: "Test Organizer",
                description: "Delete description",
                event_date: "2099-05-09",
                event_time: "19:00:00",
                end_date: null,
                end_time: null,
                location: "PAC",
                university: "UW",
                region: "Waterloo",
                capacity: 100
            }
        ];

        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => mockEvents
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ message: "Event deleted successfully" })
            });

        renderMyEvents();

        await waitFor(() => {
            expect(screen.getByText("Approved Delete Event")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: "Delete Event" }));
        fireEvent.click(screen.getByRole("button", { name: "Delete" }));

        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalledWith(
                "/api/my-events/approved/6",
                expect.objectContaining({
                    method: "DELETE"
                })
            );
            expect(window.alert).toHaveBeenCalledWith("Event deleted successfully.");
        });
    });
});