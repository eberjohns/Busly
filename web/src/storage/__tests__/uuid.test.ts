import { describe, expect, it, vi } from 'vitest';
import { uuid } from '../uuid';

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('uuid', () => {
  it('generates a valid v4 UUID using crypto.randomUUID when available', () => {
    const id = uuid();
    expect(id).toMatch(UUID_V4_RE);
  });

  it('falls back to crypto.getRandomValues when randomUUID is unavailable', () => {
    const original = crypto.randomUUID;
    vi.stubGlobal('crypto', {
      getRandomValues: (arr: Uint8Array) => {
        for (let i = 0; i < arr.length; i += 1) {
          arr[i] = (i * 17 + 3) % 256;
        }
        return arr;
      },
    });

    try {
      const id = uuid();
      expect(id).toMatch(UUID_V4_RE);
    } finally {
      vi.stubGlobal('crypto', { ...crypto, randomUUID: original });
      vi.unstubAllGlobals();
    }
  });
});
