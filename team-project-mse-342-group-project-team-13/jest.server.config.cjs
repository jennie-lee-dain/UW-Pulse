module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/**/*.test.js'],
  modulePathIgnorePatterns: ['<rootDir>/client/'],
  watchPathIgnorePatterns: ['<rootDir>/client/'],
  projects: [
    {
      displayName: 'server',
      testEnvironment: 'node',
      testMatch: [
        '<rootDir>/__tests__/mai.events.test.js',
        '<rootDir>/__tests__/mitchell.events.test.js',
        '<rootDir>/__tests__/admin.reports.test.js',
        '<rootDir>/__tests__/admin.operations.test.js',
        '<rootDir>/__tests__/server.bookmarks.test.js',
        '<rootDir>/__tests__/server.organizer.test.js'
      ],
    },
    {
      displayName: 'client',
      testEnvironment: 'jsdom',
      testMatch: [
        '<rootDir>/__tests__/jennie.events.test.js',
        '<rootDir>/__tests__/maher.events.test.js',
        '<rootDir>/__tests__/mai.events.sprint2.test.js',
        '<rootDir>/__tests__/jennie.events.sprint2.test.js',
        '<rootDir>/__tests__/dashboard.test.js',
        '<rootDir>/__tests__/client.organizer.test.js'
      ],
      modulePaths: ['<rootDir>/client/node_modules'],
      moduleDirectories: ['node_modules', 'client/node_modules'],
    },
  ],
};