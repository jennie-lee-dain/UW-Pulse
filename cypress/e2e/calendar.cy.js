describe('Calendar', () => {
  const today = new Date();

  // format a date object to 'YYYY-MM-DD' string
  const fmt = (d) => {
    const yyyy = d.getFullYear();
    // months are 0-indexed so add 1
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // create a date 2 days from today
  const inTwo = new Date(today);
  inTwo.setDate(today.getDate() + 2);

  // create a date 10 days from today
  const inTen = new Date(today);
  inTen.setDate(today.getDate() + 10);

  // mock events used to stub the API response
  const mockCalendarEvents = [
    {
      event_id: 201,
      title: 'Calendar Test Event 1',
      university: 'UW',
      region: 'Waterloo',
      location: 'SLC',
      event_date: fmt(inTwo),
      event_time: '10:00:00'
    },
    {
      event_id: 202,
      title: 'Calendar Test Event 2',
      university: 'Laurier',
      region: 'Waterloo',
      location: 'Campus',
      event_date: fmt(inTen),
      event_time: '14:00:00'
    }
  ];

  beforeEach(() => {
    // intercept the events API and return mock data
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: mockCalendarEvents
    }).as('getCalendarEvents');

    cy.visit('/calendar');
    // wait for events to load before running assertions
    cy.wait('@getCalendarEvents');
  });

  // basic render check
  it('renders the calendar page heading', () => {
    cy.contains('Calendar').should('be.visible');
  });

  // shows event count for the month
  it('shows the monthly event count', () => {
    cy.contains(/\d+ events? this month/).should('be.visible');
  });

  // month navigation should be visible
  it('shows month and year display', () => {
    // Calendar should display the current month and year
    const monthYearText = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    cy.contains(monthYearText).should('be.visible');
  });

  // calendar grid should be visible
  it('shows the calendar grid with day columns', () => {
    cy.contains('Sun').should('be.visible');
    cy.contains('Mon').should('be.visible');
  });

  // empty state when no events
  it('shows empty state when no events are loaded', () => {
    // override the intercept with an empty array to simulate no events
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: []
    }).as('emptyEvents');

    cy.visit('/calendar');
    cy.wait('@emptyEvents');

    cy.contains('0 events this month').should('be.visible');
  });
});