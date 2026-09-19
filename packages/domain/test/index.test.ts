import { describe, expect, it } from 'vitest';
import { DOMAIN_VERSION } from '../src/index.js';

describe('DOMAIN_VERSION', () => {
  it('is defined', () => {
    expect(DOMAIN_VERSION).toBe('0.1.0');
  });
});
