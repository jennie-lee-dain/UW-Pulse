describe('Event Feed filters', () => {
  // build date strings relative to today so the tests do not go stale
  const today = new Date();
  const fmt = (d) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const inThree = new Date(today);
  inThree.setDate(today.getDate() + 3);

  const inTen = new Date(today);
  inTen.setDate(today.getDate() + 10);

  // stub events so filter behavior is predictable
  const mockEvents = [
    {
      event_id: 1,
      title: 'Event Today',
      university: 'UW',
      region: 'Waterloo',
      location: 'SLC',
      event_date: fmt(today),
      event_time: '10:00:00',
      end_date: fmt(today),
      end_time: '12:00:00',
      tags: 'career,free'
    },
    {
      event_id: 2,
      title: 'Event In Three Days',
      university: 'UW',
      region: 'Waterloo',
      location: 'DC',
      event_date: fmt(inThree),
      event_time: '14:00:00',
      end_date: fmt(inThree),
      end_time: '16:00:00',
      tags: 'sports'
    },
    {
      event_id: 3,
      title: 'Event In Ten Days',
      university: 'Laurier',
      region: 'Waterloo',
      location: 'Campus',
      event_date: fmt(inTen),
      event_time: '18:00:00',
      end_date: fmt(inTen),
      end_time: '20:00:00',
      tags: 'career'
    }
  ];

  beforeEach(() => {
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: mockEvents
    }).as('getEvents');

    cy.visit('/events');
    cy.wait('@getEvents');
  });

  // all events should appear before filters are applied
  it('loads and displays all events on the feed', () => {
    cy.contains('Event Today').should('be.visible');
    cy.contains('Event In Three Days').should('be.visible');
    cy.contains('Event In Ten Days').should('be.visible');
  });

  // today filter should only show todays event
  it('shows only today\'s events when Today is clicked', () => {
    cy.contains('button', 'Today').click();

    cy.contains('Event Today').should('be.visible');
    cy.contains('Event In Three Days').should('not.exist');
    cy.contains('Event In Ten Days').should('not.exist');
  });

  // this week filter should keep events within the next 7 days
  it('shows events within the next 7 days when This week is clicked', () => {
    cy.contains('button', /This Week/i).click();

    cy.contains('Event Today').should('be.visible');
    cy.contains('Event In Three Days').should('be.visible');
    cy.contains('Event In Ten Days').should('not.exist');
  });

  // category filter should keep only matching tag events
  it('filters events by category tag', () => {
    // second combobox is the category dropdown
    cy.get('div[role="combobox"]').eq(1).click();
    cy.contains('li', /sports/i).click();

    cy.contains('Event In Three Days').should('be.visible');
    cy.contains('Event Today').should('not.exist');
    cy.contains('Event In Ten Days').should('not.exist');
  });

  // free button should keep only events tagged free
  it('shows only free events when Free is clicked', () => {
    cy.contains('button', 'Free').click();

    cy.contains('Event Today').should('be.visible');
    cy.contains('Event In Three Days').should('not.exist');
    cy.contains('Event In Ten Days').should('not.exist');
  });

  // empty state should appear when no events match the filter
  it('shows empty state when no events match the selected filter', () => {
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: [
        {
          event_id: 99,
          title: 'Future Only Event',
          university: 'UW',
          region: 'Waterloo',
          location: 'SLC',
          event_date: fmt(inTen),
          event_time: '10:00:00',
          tags: 'sports'
        }
      ]
    }).as('futureOnly');

    cy.visit('/events');
    cy.wait('@futureOnly');

    cy.contains('button', 'Today').click();

    cy.contains('No events found').should('be.visible');
    cy.contains('Future Only Event').should('not.exist');
  });

  // clear should restore the full list
  it('restores all events after clearing filters', () => {
    cy.contains('button', 'Today').click();
    cy.contains('Event In Three Days').should('not.exist');

    cy.contains('button', 'Clear').click();

    cy.contains('Event Today').should('be.visible');
    cy.contains('Event In Three Days').should('be.visible');
    cy.contains('Event In Ten Days').should('be.visible');
  });
});