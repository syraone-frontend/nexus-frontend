import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Ensure RTL tears down between tests
afterEach(() => {
  cleanup();
});
