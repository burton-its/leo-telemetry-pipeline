import type { DashboardSnapshot } from './types';

export async function getDashboardSnapshot(hours: number): Promise<DashboardSnapshot> {
  const response = await fetch(`/api/dashboard?hours=${hours}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Data request failed: HTTP ${response.status}`);
  return response.json();
}
