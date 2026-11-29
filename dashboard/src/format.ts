import type { Observation } from './types';

export function formatUtcTime(value: string | null | undefined): string {
    if (!value) {
        return '—';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return 'Invalid timestamp';
    }
    return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
    if (value == null || !Number.isFinite(value)) {
        return '—';
    }
    return value.toFixed(digits);
}

export function getDecodedContents(observation: Observation): string {
    const aprs = observation.fields.aprs;
    return String(aprs?.text ?? aprs?.status ?? aprs?.comment
        ?? observation.fields.info ?? '—');
}
