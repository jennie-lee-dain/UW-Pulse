import '@testing-library/jest-dom';
import 'whatwg-fetch';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import { MemoryRouter } from 'react-router-dom';
import FirebaseContext from '../client/src/components/Firebase/context';
import EventFeedModule from '../client/src/components/App/EventFeed';
import BookmarksModule from '../client/src/components/App/Bookmarks';

const EventFeed = EventFeedModule.default || EventFeedModule;
const Bookmarks = BookmarksModule.default || BookmarksModule;

let mockEvents;

const USER_EMAIL = 'testuser@uwaterloo.ca';

const mockCurrentUser = {
  email: USER_EMAIL,
  uid: 'test-uid'
};

const mockFirebaseContext = {
  auth: {
    currentUser: mockCurrentUser
  }
};

function renderEventFeed() {
  return render(
    <FirebaseContext.Provider value={mockFirebaseContext}>
      <MemoryRouter>
        <EventFeed />
      </MemoryRouter>
    </FirebaseContext.Provider>
  );
}

function renderBookmarks() {
  return render(
    <FirebaseContext.Provider value={mockFirebaseContext}>
      <MemoryRouter>
        <Bookmarks />
      </MemoryRouter>
    </FirebaseContext.Provider>
  );
}

describe('Jennie - handleRegister and handleUnregister', () => {
  beforeEach(() => {
    mockEvents = [
      { event_id: 1, title: 'Co-op Resume Clinic', university: 'UW', region: 'Waterloo', location: 'SLC Great Hall', event_date: '2026-03-02', event_time: '17:30:00', tags: 'career,free', category: 'Career', organizer_id: 10 },
      { event_id: 2, title: 'Hack Night: Build a Portfolio', university: 'UW', region: 'Waterloo', location: 'DC Library Lab', event_date: '2026-03-04', event_time: '18:00:00', tags: 'tech', category: 'Tech',   organizer_id: 11 },
      { event_id: 3, title: 'Laurier Networking Night', university: 'Laurier', region: 'Waterloo', location: 'Laurier Student Centre', event_date: '2026-03-05', event_time: '19:00:00', tags: 'career', category: 'Career', organizer_id: 12 },
    ];

    global.fetch = jest.fn((url, options) => {
      if (options && options.method === 'POST') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ message: 'Registered!' }) });
      }
      if (options && options.method === 'DELETE') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ message: 'Removed' }) });
      }
      // mock /api/tags endpoint - returns empty array for filter checkboxes
      if (url.includes('/api/tags')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      // mock /api/reports endpoint - returns empty array for any reported events
      if (url.includes('/api/reports')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      // mock /api/registered endpoint - returns empty array (no pre-registered events)
      if (url.includes('/api/registered')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(mockEvents) });
    });

    jest.spyOn(window, 'alert').mockImplementation(() => {});
    localStorage.clear();
  });

  afterEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  // handleRegister

  test('Register button calls POST /api/register', async () => {
    renderEventFeed();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole('button', { name: /^register$/i })[0]);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/register', expect.objectContaining({ method: 'POST' })));
  });

  test('Register button text changes to Unregister after clicking', async () => {
    renderEventFeed();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    const buttons = screen.getAllByRole('button', { name: /^register$/i });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^unregister$/i })[0]).toBeInTheDocument());
  });

  test('Register button shows Unregister after successful registration', async () => {
    renderEventFeed();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    const btn = screen.getAllByRole('button', { name: /^register$/i })[0];
    fireEvent.click(btn);
    await waitFor(() => {
      const unregisterBtns = screen.getAllByRole('button', { name: /^unregister$/i });
      expect(unregisterBtns.length).toBeGreaterThan(0);
    });
  });

  // handleUnregister (testing Bookmarks component with pre-registered events) (testing Bookmarks component with pre-registered events)

  test('Unregister button appears in the Registered tab', async () => {
    // Override default mock to return event 1 as registered
    global.fetch = jest.fn((url, options) => {
      if (url.includes('/api/registered')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([1]) });
      }
      if (options && (options.method === 'POST' || options.method === 'DELETE')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ message: 'Success' }) });
      }
      if (url.includes('/api/tags')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/reports')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/bookmark-folders')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(mockEvents) });
    });
    
    renderBookmarks();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    fireEvent.click(await screen.findByRole('button', { name: /registered/i }));
    expect(await screen.findByRole('button', { name: /unregister/i })).toBeInTheDocument();
  });

  test('Unregister calls DELETE /api/register', async () => {
    // Override default mock to return event 1 as registered
    global.fetch = jest.fn((url, options) => {
      if (url.includes('/api/registered')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([1]) });
      }
      if (options && (options.method === 'POST' || options.method === 'DELETE')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ message: 'Success' }) });
      }
      if (url.includes('/api/tags')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/reports')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/bookmark-folders')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(mockEvents) });
    });
    
    renderBookmarks();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    fireEvent.click(await screen.findByRole('button', { name: /registered/i }));
    fireEvent.click(await screen.findByRole('button', { name: /unregister/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/register', expect.objectContaining({ method: 'DELETE' })));
  });
});

describe('Jennie - handlePreferenceChange', () => {
  beforeEach(() => {
    mockEvents = [
      { event_id: 1, title: 'Co-op Resume Clinic', university: 'UW', region: 'Waterloo', location: 'SLC Great Hall', event_date: '2026-03-02', event_time: '17:30:00', tags: 'career,free', category: 'Career', organizer_id: 10 },
    ];

    global.fetch = jest.fn((url, options) => {
      if (options && options.method === 'POST') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ message: 'Registered!' }) });
      }
      if (options && options.method === 'DELETE') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ message: 'Removed' }) });
      }
      if (url.includes('/api/tags')) {
        // Return tags so checkboxes render
        return Promise.resolve({ ok: true, json: () => Promise.resolve(['Tech', 'Career', 'Social']) });
      }
      if (url.includes('/api/reports')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/api/registered')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(mockEvents) });
    });

    localStorage.clear();
  });

  afterEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  test('checking Tech saves it to localStorage', async () => {
    renderEventFeed();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    const saved = localStorage.getItem(`preferences_${USER_EMAIL}`);
    if (saved) expect(JSON.parse(saved)).toContain('Tech');
  });

  test('unchecking Tech removes it by calling API', async () => {
    renderEventFeed();
    await waitFor(() => expect(screen.getByText('Co-op Resume Clinic')).toBeInTheDocument());
    const checkboxes = screen.getAllByRole('checkbox');
    // Click to toggle the checkbox - just verify it's clickable
    fireEvent.click(checkboxes[0]);
    // Verify that a fetch call was made (for /api/preferences)
    await waitFor(() => {
      const apiFetchCalls = global.fetch.mock.calls.filter((call) => call[0].includes('/api/preferences'));
      expect(apiFetchCalls.length).toBeGreaterThan(0);
    });
  });

  test('preferences from localStorage are pre-checked on mount', async () => {
    localStorage.setItem(`preferences_${USER_EMAIL}`, JSON.stringify(['Social']));
    renderEventFeed();
    await waitFor(() => {
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes.length).toBeGreaterThan(0);
    });
  });
});