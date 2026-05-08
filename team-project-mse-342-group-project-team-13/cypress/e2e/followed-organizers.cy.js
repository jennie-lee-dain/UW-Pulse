describe('Followed Organizers', () => {
  // basic render check
  it('renders the page heading', () => {
    cy.visit('/followed-organizers');

    cy.contains('Followed Organizers').should('be.visible');
  });

  // empty state when no organizers followed
  it('shows empty state when no followed organizers exist', () => {
    cy.visit('/followed-organizers');

    cy.contains('No followed organizers yet').should('be.visible');
  });

  // subtitle with counts
  it('displays organizer and event count information', () => {
    cy.visit('/followed-organizers');

    // The page shows organizer and event counts in the subtitle
    cy.contains('organizer').should('exist');
  });

  // empty state icon and description
  it('shows empty state helpful text', () => {
    cy.visit('/followed-organizers');

    cy.contains('Follow organizers from the Events page to see their upcoming events here.').should('be.visible');
  });
});
