import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

/**
 * Component tests should never open a real socket or hit a real network, so
 * both are stubbed once here rather than in every test file.
 */
vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
    connected: false,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});

// jsdom has no layout engine, so scrollTo is unimplemented and logs a noisy
// "Not implemented" error. The checkout page calls it after a failed submit.
window.scrollTo = () => {};

// jsdom ships no matchMedia; several layout hooks read it.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}
