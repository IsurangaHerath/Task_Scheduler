import { describe, it, expect, vi, afterEach } from 'vitest';

const loadApi = async () => {
    vi.resetModules();
    return (await import('./api')).default;
};

describe('api base URL', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('defaults to /api', async () => {
        vi.stubEnv('VITE_API_URL', '');
        expect((await loadApi()).defaults.baseURL).toBe('/api');
    });

    it('appends /api when missing', async () => {
        vi.stubEnv('VITE_API_URL', 'https://example.com/');
        expect((await loadApi()).defaults.baseURL).toBe('https://example.com/api');
    });

    it('does not double /api', async () => {
        vi.stubEnv('VITE_API_URL', 'https://example.com/api/');
        expect((await loadApi()).defaults.baseURL).toBe('https://example.com/api');
    });
});
