describe('Auth', () => {
  beforeEach(() => {
    cy.visit('/');
  });

  // sign in form should be visible on first load
  it('renders the sign in form on load', () => {
    cy.contains('Sign In').should('be.visible');
    cy.get('input[placeholder="WatIAm@uwaterloo.ca"]').should('be.visible');
    cy.get('input[placeholder="Enter your password"]').should('be.visible');
    cy.contains('button', 'Sign In').should('be.visible');
  });

  // switching tabs should show the sign up fields
  it('shows the sign up form when Sign Up tab is clicked', () => {
    cy.contains('Sign Up').click();

    cy.get('input[placeholder="John Doe"]').should('be.visible');
    cy.get('input[placeholder="Min 6 characters"]').should('be.visible');
  });

  // preference options should be visible on the signup form
  it('shows event preference options on the sign up form', () => {
    cy.contains('Sign Up').click();

    cy.contains('Select Your Event Interests').should('be.visible');
    cy.contains('Tech').should('be.visible');
    cy.contains('Career').should('be.visible');
    cy.contains('Social').should('be.visible');
  });

  // bottom link should also switch to signup mode
  it('switches to sign up when the bottom Sign Up link is clicked', () => {
    cy.contains("Don't Have An Account?").should('be.visible');
    cy.contains('Sign Up').last().click();

    cy.get('input[placeholder="John Doe"]').should('be.visible');
  });

  // logout should return the user to the login page
  it('returns to the login page after logging out', () => {
    cy.intercept('GET', '**/api/events', {
      statusCode: 200,
      body: []
    }).as('getEvents');

    cy.visit('/events');
    cy.wait('@getEvents');

    // open the app bar account menu
    cy.get('header button').last().click();
    cy.contains('Log Out').click();

    cy.location('pathname').should('eq', '/');
    cy.contains('Sign In').should('be.visible');
  });
});