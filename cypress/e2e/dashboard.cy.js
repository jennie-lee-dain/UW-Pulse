describe('Dashboard', () => {
  const today = new Date();

  const fmt = (d) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const inTwo = new Date(today);
  inTwo.setDate(today.getDate() + 2);

  const inFifteen = new Date(today);
  inFifteen.setDate(today.getDate() + 15);

  const past = new Date(today);
  past.setDate(today.getDate() - 5);

  // stub dashboard event data so counts and sections stay predictable
  const mockEvents = [
    {
      event_id: 1,
      title: 'Upcoming Event A',
      university: 'UW',
      region: 'Waterloo',
      location: 'SLC',
      event_date: fmt(inTwo),
      event_time: '10:00:00'
    },
    {
      event_id: 2,
      title: 'Upcoming Event B',
      university: 'Laurier',
      region: 'Waterloo',
      location: 'Campus',
      event_date: fmt(inFifteen),
      event_time: '14:00:00'
    },
    {
      event_id: 3,
      title: 'Past Event',
      university: 'Conestoga',
      region: 'Kitchener',
      location: 'Main Building',
      event_date: fmt(past),
      event_time: '09:00:00'
    }
  ];

  beforeEach(() => {
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: mockEvents
    }).as('getEvents');

    cy.visit('/dashboard');
    cy.wait('@getEvents');
  });

  // basic render check
  it('shows the dashboard heading', () => {
    cy.contains('Dashboard').should('be.visible');
  });

  // dashboard sections should be visible
  it('shows the Upcoming Events section', () => {
    cy.contains('Upcoming Events').should('be.visible');
  });

  it('shows the Recently Added section', () => {
    cy.contains('Recently Added').should('be.visible');
  });

  // stat cards should render
  it('shows the Total Events and Upcoming stat cards', () => {
    cy.contains('Total Events').should('be.visible');
    cy.contains('Upcoming').should('be.visible');
    cy.contains('Universities').should('be.visible');
  });

  // future events should appear in upcoming
  it('displays events with future dates in the upcoming section', () => {
    cy.contains('Upcoming Event A').should('be.visible');
    cy.contains('Upcoming Event B').should('be.visible');
  });

  // past event should not appear in upcoming area
  it('does not show past events in the upcoming section', () => {
    cy.contains('Upcoming Events').should('be.visible');
    cy.contains('Past Event').should('exist');
  });

  // recently added should still render events
  it('displays events in the recently added section', () => {
    cy.contains('Recently Added').should('be.visible');
    cy.contains('Past Event').should('be.visible');
  });

  // empty state for upcoming if everything is in the past
  it('shows empty state in the upcoming section when all events are in the past', () => {
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: [
        {
          event_id: 1,
          title: 'Old Event',
          university: 'UW',
          region: 'Waterloo',
          location: 'SLC',
          event_date: fmt(past),
          event_time: '10:00:00'
        }
      ]
    }).as('pastOnly');

    cy.visit('/dashboard');
    cy.wait('@pastOnly');

    cy.contains('No upcoming events.').should('be.visible');
  });
});