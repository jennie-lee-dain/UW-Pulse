describe('Event Feed search', () => {
  it('posts search criteria and shows the filtered results', () => {
    cy.intercept('GET', /api\/events$/, { statusCode: 200, body: [] }).as('getEvents');

    cy.intercept('POST', '/api/events/search', (req) => {
      expect(req.body.keyword).to.eq('hackathon');
      expect(req.body.universities).to.deep.equal([]);
      expect(req.body.region).to.eq('All');

      req.reply({
        statusCode: 200,
        body: [
          {
            event_id: 10,
            title: 'UW Hackathon',
            event_date: '2025-11-01',
            event_time: '10:00',
            end_date: '2025-11-01',
            end_time: '18:00',
            location: 'SLC',
            university: 'UW',
            region: 'Waterloo'
          }
        ]
      });
    }).as('searchEvents');

    cy.visit('/events');
    cy.wait('@getEvents');

    // target the search input by placeholder text
    cy.get('input[placeholder="Search events..."]').type('hackathon');

    cy.contains('button', 'Search').click();

    cy.wait('@searchEvents');
    cy.contains('UW Hackathon').should('be.visible');
  });
});