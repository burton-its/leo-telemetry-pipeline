export const ISS_NORAD_ID = 25544;

export const satellites = [
    { id: ISS_NORAD_ID, name: 'ISS (ZARYA)', color: '--iss' },
    { id: 20580, name: 'Hubble', color: '--hubble' },
    { id: 48274, name: 'Tiangong', color: '--tiangong' },
    { id: 7530, name: 'AO-7', color: '--ao7' },
];

export const FRAMES_PER_PAGE = 30;
export const DEFAULT_HISTORY_HOURS = 168;
export const FRAME_POLL_MS = 30_000;
export const ORBIT_POLL_MS = 15_000;
