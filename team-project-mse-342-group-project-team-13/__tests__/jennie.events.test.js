import '@testing-library/jest-dom';
import 'whatwg-fetch';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import { MemoryRouter } from 'react-router-dom';
import EventFeedModule from '../client/src/components/App/EventFeed';
const EventFeed = EventFeedModule.default || EventFeedModule;

const mockEvents = [
  { event_id: 1, title: 'Co-op Resume Clinic', university: 'UW', region: 'Waterloo', location: 'SLC Great Hall', event_date: '2026-03-02', event_time: '17:30:00' },
  { event_id: 2, title: 'Hack Night: Build a Portfolio Site', university: 'UW', region: 'Waterloo', location: 'DC Library Lab', event_date: '2026-03-04', event_time: '18:00:00' },
  { event_id: 3, title: 'Laurier Networking Night', university: 'Laurier', region: 'Waterloo', location: 'Laurier Student Centre', event_date: '2026-03-05', event_time: '19:00:00' },
];

beforeEach(() => {
  global.fetch = jest.fn((url, options) => {
    if (options && options.method === 'POST') {
      const body = JSON.parse(options.body);
      const filtered = mockEvents.filter(e =>
        e.title.toLowerCase().includes(body.keyword.toLowerCase())
      );
      return Promise.resolve({ json: () => Promise.resolve(filtered) });
    }
    return Promise.resolve({ json: () => Promise.resolve(mockEvents) });
  });
});

afterEach(() => {
  jest.clearAllMocks();
});

describe('Jennie - Events Page (Frontend)', () => {

  test('events are loaded and displayed on page mount', async () => {
    render(<MemoryRouter><EventFeed /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument();
      expect(screen.getByText('Hack Night: Build a Portfolio Site')).toBeInTheDocument();
      expect(screen.getByText('Laurier Networking Night')).toBeInTheDocument();
    });

    expect(global.fetch).toHaveBeenCalledWith('/api/events');
  });

  test('search filters events by keyword', async () => {
    render(<MemoryRouter><EventFeed /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());

    fireEvent.change(screen.getByPlaceholderText(/search events/i), {
      target: { value: 'Hack Night' },
    });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(screen.getByText('Hack Night: Build a Portfolio Site')).toBeInTheDocument();
      expect(screen.queryByText('Co-op Resume Clinic')).not.toBeInTheDocument();
      expect(screen.queryByText('Laurier Networking Night')).not.toBeInTheDocument();
    });
  });

  test('search returns no results when keyword does not match any event', async () => {
    render(<MemoryRouter><EventFeed /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());

    fireEvent.change(screen.getByPlaceholderText(/search events/i), {
      target: { value: 'zzz not a real event' },
    });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(screen.getByText('No events found')).toBeInTheDocument();
      expect(screen.queryByText('Co-op Resume Clinic')).not.toBeInTheDocument();
      expect(screen.queryByText('Hack Night: Build a Portfolio Site')).not.toBeInTheDocument();
      expect(screen.queryByText('Laurier Networking Night')).not.toBeInTheDocument();
    });
  });

});