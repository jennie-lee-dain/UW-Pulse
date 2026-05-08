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
        body.universities.length === 0 || body.universities.includes(e.university)
      );
      return Promise.resolve({ json: () => Promise.resolve(filtered) });
    }
    return Promise.resolve({ json: () => Promise.resolve(mockEvents) });
  });
});

afterEach(() => {
  jest.clearAllMocks();
});

describe('Maher - Events Page (Frontend)', () => {

  test('sorting by Latest First reverses the event order', async () => {
    render(<MemoryRouter><EventFeed /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /latest first/i }));

    await waitFor(() => {
      const laurierIndex = document.body.innerHTML.indexOf('Laurier Networking Night');
      const coopIndex = document.body.innerHTML.indexOf('Co-op Resume Clinic');
      expect(laurierIndex).toBeLessThan(coopIndex);
    });
  });

  test('region filter button shows only events from that university', async () => {
    render(<MemoryRouter><EventFeed /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /^laurier$/i }));

    await waitFor(() => {
      expect(screen.getByText('Laurier Networking Night')).toBeInTheDocument();
      expect(screen.queryByText('Co-op Resume Clinic')).not.toBeInTheDocument();
      expect(screen.queryByText('Hack Night: Build a Portfolio Site')).not.toBeInTheDocument();
    });
  });

  test('ALL button resets university filter and shows all events', async () => {
    render(<MemoryRouter><EventFeed /></MemoryRouter>);

    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());

    // first filter by Laurier
    fireEvent.click(screen.getByRole('button', { name: /^laurier$/i }));
    await waitFor(() => {
      expect(screen.queryByText('Co-op Resume Clinic')).not.toBeInTheDocument();
    });

    // then reset with ALL
    fireEvent.click(screen.getByRole('button', { name: /^all$/i }));

    await waitFor(() => {
      expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument();
      expect(screen.getByText('Hack Night: Build a Portfolio Site')).toBeInTheDocument();
      expect(screen.getByText('Laurier Networking Night')).toBeInTheDocument();
    });
  });

});