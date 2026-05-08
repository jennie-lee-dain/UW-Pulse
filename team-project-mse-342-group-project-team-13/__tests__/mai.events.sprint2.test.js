import '@testing-library/jest-dom';
import 'whatwg-fetch';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import { MemoryRouter } from 'react-router-dom';
import EventFeedModule from '../client/src/components/App/EventFeed';

const EventFeed = EventFeedModule.default || EventFeedModule;

let mockEvents;

function dateString(daysOffset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Renders EventFeed with router
function renderEventFeed() {
  return render(
    <MemoryRouter>
      <EventFeed />
    </MemoryRouter>
  );
}

describe('Mai - EventFeed Sprint 2 (filters)', () => {
  beforeEach(() => {
    global.fetch = jest.fn((url, options) => {
      if (options && options.method === 'POST') {
        const body = JSON.parse(options.body);
        const filtered = mockEvents.filter(
          (e) =>
            (!body.keyword ||
              body.keyword === '' ||
              e.title.toLowerCase().includes(body.keyword.toLowerCase())) &&
            (body.universities?.length === 0 ||
              (body.universities && body.universities.includes(e.university))) &&
            (!body.region || body.region === 'All' || e.region === body.region)
        );
        return Promise.resolve({ json: () => Promise.resolve(filtered) });
      }

      // Mmck endpoints for filter and preference features
      if (url.includes('/api/tags')) {
        // return empty array - no custom tags in these tests
        return Promise.resolve({ json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/reports')) {
        // return empty array - no reported events in these tests
        return Promise.resolve({ json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/registered')) {
        // return empty array - no pre-registered events in these tests
        return Promise.resolve({ json: () => Promise.resolve([]) });
      }

      return Promise.resolve({ json: () => Promise.resolve(mockEvents) });
    });
  });

  beforeEach(() => {
    const todayStr = dateString(0);
    const inThreeDays = dateString(3);
    const inTenDays = dateString(10);

    mockEvents = [
      {
        event_id: 1,
        title: 'Event Today',
        university: 'UW',
        region: 'Waterloo',
        location: 'SLC',
        event_date: todayStr,
        event_time: '10:00',
        tags: 'career,free',
      },
      {
        event_id: 2,
        title: 'Event In Three Days',
        university: 'UW',
        region: 'Waterloo',
        location: 'DC',
        event_date: inThreeDays,
        event_time: '14:00',
        tags: 'sports',
      },
      {
        event_id: 3,
        title: 'Event In Ten Days',
        university: 'Laurier',
        region: 'Waterloo',
        location: 'Campus',
        event_date: inTenDays,
        event_time: '18:00',
        tags: 'career',
      },
    ];
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('events are loaded and displayed on mount', async () => {
    renderEventFeed();

    await waitFor(() => {
      expect(screen.getByText('Event Today')).toBeInTheDocument();
      expect(screen.getByText('Event In Three Days')).toBeInTheDocument();
      expect(screen.getByText('Event In Ten Days')).toBeInTheDocument();
    });

    expect(global.fetch).toHaveBeenCalledWith('/api/events');
  });

  test('today filter shows only events with event_date today', async () => {
    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Event Today')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /today/i }));

    await waitFor(() => {
      expect(screen.getByText('Event Today')).toBeInTheDocument();
      expect(screen.queryByText('Event In Three Days')).not.toBeInTheDocument();
      expect(screen.queryByText('Event In Ten Days')).not.toBeInTheDocument();
    });
  });

  test('this week filter shows only events within the next 7 days', async () => {
    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Event Today')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /this week/i }));

    await waitFor(() => {
      expect(screen.getByText('Event Today')).toBeInTheDocument();
      expect(screen.getByText('Event In Three Days')).toBeInTheDocument();
      expect(screen.queryByText('Event In Ten Days')).not.toBeInTheDocument();
    });
  });

  test('when no events match today, empty state is shown', async () => {
    mockEvents = [
      {
        event_id: 1,
        title: 'Next Week Only',
        university: 'UW',
        region: 'Waterloo',
        location: 'SLC',
        event_date: dateString(7),
        event_time: '10:00',
      },
    ];

    global.fetch = jest.fn(() =>
      Promise.resolve({ json: () => Promise.resolve(mockEvents) })
    );

    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Next Week Only')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /today/i }));

    await waitFor(() => {
      expect(screen.getByText('No events found')).toBeInTheDocument();
      expect(screen.queryByText('Next Week Only')).not.toBeInTheDocument();
    });
  });

  test('when no events match this week, empty state is shown', async () => {
    mockEvents = [
      {
        event_id: 1,
        title: 'Far Future',
        university: 'UW',
        region: 'Waterloo',
        location: 'SLC',
        event_date: dateString(14),
        event_time: '10:00',
      },
    ];

    global.fetch = jest.fn(() =>
      Promise.resolve({ json: () => Promise.resolve(mockEvents) })
    );

    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Far Future')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /this week/i }));

    await waitFor(() => {
      expect(screen.getByText('No events found')).toBeInTheDocument();
      expect(screen.queryByText('Far Future')).not.toBeInTheDocument();
    });
  });

  test('clearing the date filter shows all events again', async () => {
    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Event Today')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /today/i }));

    await waitFor(() => {
      expect(screen.getByText('Event Today')).toBeInTheDocument();
      expect(screen.queryByText('Event In Three Days')).not.toBeInTheDocument();
    });

    const clearButtons = screen.getAllByRole('button', { name: /clear/i });
    fireEvent.click(clearButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Event Today')).toBeInTheDocument();
      expect(screen.getByText('Event In Three Days')).toBeInTheDocument();
      expect(screen.getByText('Event In Ten Days')).toBeInTheDocument();
    });
  });

  test('filtering by category tag shows only matching events', async () => {
    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Event Today')).toBeInTheDocument());

    const categorySelect = screen.getAllByRole('combobox')[1];
    fireEvent.mouseDown(categorySelect);
    fireEvent.click(screen.getByRole('option', { name: /sports/i }));

    await waitFor(() => {
      expect(screen.getByText('Event In Three Days')).toBeInTheDocument();
      expect(screen.queryByText('Event Today')).not.toBeInTheDocument();
      expect(screen.queryByText('Event In Ten Days')).not.toBeInTheDocument();
    });
  });

  test('free filter shows only events tagged free', async () => {
    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Event Today')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /free/i }));

    await waitFor(() => {
      expect(screen.getByText('Event Today')).toBeInTheDocument();
      expect(screen.queryByText('Event In Three Days')).not.toBeInTheDocument();
      expect(screen.queryByText('Event In Ten Days')).not.toBeInTheDocument();
    });
  });

  test('fetches events on mount using the mocked endpoint', async () => {
    renderEventFeed();

    await waitFor(() => expect(screen.getByText('Event Today')).toBeInTheDocument());

    expect(global.fetch).toHaveBeenCalledWith('/api/events');
  });
});