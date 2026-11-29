export type Fields = {
    src?: string;
    dest?: string;
    path?: string[];
    pid?: number;
    info?: string;
    info_len?: number;
    aprs?: Record<string, unknown> | null;
};
export type Observation = {
    id: string;
    timestamp: string;
    station: string;
    stationId: number | null;
    frameHex: string;
    error: string | null;
    parseStatus: 'parsed' | 'error';
    crcOk: boolean | null;
    packetType: string | null;
    fields: Fields;
};
export type Position = {
    id: number;
    sender: string;
    packet_type?: string;
    latitude: number;
    longitude: number;
    ts: string;
};
export type DashboardSnapshot = {
    observations: Observation[];
    updatedAt: string;
    databaseReady: boolean;
    health: {
        total: number;
        decoded: number;
        rejected: number;
        stations: number;
        lastSeen: string | null;
    };
    historyHours: number;
    reception: {
        start: string;
        end: string;
        count: number;
    }[];
    positions: Position[];
    packetTypes: {
        packet_type: string | null;
        n: number;
    }[];
    diagnostics: {
        rawFrames?: number;
        pendingFrames?: number;
        lastRun?: Record<string, unknown> | null;
    };
};
export type Orbit = {
    norad_id: number;
    sat_name: string;
    intl_designator: string;
    latitude_deg: number;
    longitude_deg: number;
    altitude_km: number;
    speed_inertial_kms: number;
    speed_earth_kms: number;
    speed_ground_kms: number;
    inclination_deg: number;
    tle_age_hours: number;
    utc_epoch: string;
    computed_at: string;
    period_minutes: number | null;
    line1: string;
    line2: string;
};
