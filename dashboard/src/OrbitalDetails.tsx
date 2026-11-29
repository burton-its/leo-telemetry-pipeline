import type { Orbit } from './types';
import { satellites } from './satellites';
import { formatUtcTime, formatNumber } from './format';

type OrbitalDetailsProps = {
    orbits: Orbit[];
    selected: number;
    orbitError: string;
};

export default function OrbitalDetails({ orbits, selected, orbitError }: OrbitalDetailsProps) {
    const orbit = orbits.find(orbit => orbit.norad_id === selected);
    const selectedSatellite = satellites.find(satellite => satellite.id === selected);
    return (
        <section className="orbit">
            <h2>{orbit?.sat_name ?? selectedSatellite?.name}</h2>
            <p className="muted">Calculated orbital state · NORAD {selected}</p>
            {orbitError && (
                <p className="error">Orbit request failed: {orbitError}</p>
            )}
            {!orbit ? (
                <p>No orbital data returned yet.</p>
            ) : (
                <>
                    <dl>
                        <dt>Latitude</dt>
                        <dd>{formatNumber(orbit.latitude_deg) + '°'}</dd>
                        <dt>Longitude</dt>
                        <dd>{formatNumber(orbit.longitude_deg) + '°'}</dd>
                        <dt>Altitude</dt>
                        <dd>{formatNumber(orbit.altitude_km, 1) + ' km'}</dd>
                        <dt>Inertial speed</dt>
                        <dd>{formatNumber(orbit.speed_inertial_kms) + ' km/s'}</dd>
                        <dt>Earth-relative speed</dt>
                        <dd>{formatNumber(orbit.speed_earth_kms) + ' km/s'}</dd>
                        <dt>Ground speed</dt>
                        <dd>{formatNumber(orbit.speed_ground_kms) + ' km/s'}</dd>
                        <dt>Inclination</dt>
                        <dd>{formatNumber(orbit.inclination_deg) + '°'}</dd>
                        <dt>Period</dt>
                        <dd>{formatNumber(orbit.period_minutes, 1) + ' min'}</dd>
                        <dt>TLE age</dt>
                        <dd>{formatNumber(orbit.tle_age_hours, 1) + ' h'}</dd>
                        <dt>Designator</dt>
                        <dd>{orbit.intl_designator}</dd>
                        <dt>TLE epoch</dt>
                        <dd>{formatUtcTime(orbit.utc_epoch)}</dd>
                        <dt>Computed</dt>
                        <dd>{formatUtcTime(orbit.computed_at)}</dd>
                    </dl>
                    <details>
                        <summary>Raw orbital elements</summary>
                        <pre>{orbit.line1 + '\n' + orbit.line2}</pre>
                    </details>
                </>
            )}
            <p className="muted">
            </p>
        </section>
    );
}
