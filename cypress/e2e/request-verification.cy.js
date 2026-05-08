describe('Organizer Verification Request', () => {
  // basic render check
  it('renders the page heading', () => {
    cy.visit('/request-verification');

    cy.contains('Organizer Verification').should('be.visible');
  });

  // shows subtitle
  it('shows the page subtitle about unlocking verification', () => {
    cy.visit('/request-verification');

    cy.contains(/Request Verification|Unlock.*Submit Events/i).should('exist');
  });

  // signed-out state message
  it('shows sign-in alert when user is not authenticated', () => {
    cy.visit('/request-verification');

    cy.contains('Please Sign In To Request Organizer Verification.').should('be.visible');
  });

  // alert styling
  it('displays alert with sign-in message', () => {
    cy.visit('/request-verification');

    // alert component should be visible
    cy.get('[role="alert"]').should('exist');
  });

  // page structure
  it('shows main content area with proper structure', () => {
    cy.visit('/request-verification');

    // page should have a main content container
    cy.get('[role="main"], main, [class*="Box"]').should('exist');
  });
});
