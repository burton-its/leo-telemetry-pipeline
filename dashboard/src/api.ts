import { satellites } from './satellites';
import type { DashboardSnapshot, Orbit } from './types';
export async function getDashboardSnapshot(hours: number): Promise<DashboardSnapshot> {
    const response = await fetch(`/api/dashboard?hours=${hours}`, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error(`Data request failed: HTTP ${response.status}`);
    }
    return response.json();
}

export async function getOrbits(): Promise<Orbit[]> {
    const query = satellites.map(satellite => `ids=${satellite.id}`).join('&');
    const response = await fetch(`/api/get-tle-telemetry?${query}`);
    if (!response.ok) {
        throw new Error(`Orbit request failed: HTTP ${response.status}`);
    }
    return response.json();
}
