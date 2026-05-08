describe('Event Feed', () => {
  it('loads and displays events from the API', () => {
    cy.intercept('GET', /api\/events/, {
      statusCode: 200,
      body: [
        {
          event_id: 1,
          title: 'Test Event 1',
          university: 'UW',
          region: 'Waterloo',
          date: '2025-12-01'
        },
        {
          event_id: 2,
          title: 'Test Event 2',
          university: 'Laurier',
          region: 'Waterloo',
          date: '2025-11-01'
        }
      ]
    }).as('getEvents');

    cy.visit('/events');

    cy.wait('@getEvents');

    cy.contains('Test Event 1').should('be.visible');
    cy.contains('Test Event 2').should('be.visible');
  });
});