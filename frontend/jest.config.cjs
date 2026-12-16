const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  clearMocks: true,
  testEnvironment: 'jsdom',
  modulePathIgnorePatterns: ['<rootDir>/.next/standalone/'],
  testPathIgnorePatterns: ['<rootDir>/tests/e2e/'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  collectCoverageFrom: [
    'src/contexts/AppContext.tsx',
    'src/contexts/AuthContext.tsx',
    'src/contexts/NotificationContext.tsx',
    'src/services/api.ts',
    'src/lib/utils.ts',
    'src/app/hooks/hook.ts',
    'src/components/common/Notification.tsx',
    'src/components/ui/LoadingSpinner.tsx',
  ],
  coverageThreshold: {
    global: {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
});
