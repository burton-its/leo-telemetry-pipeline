import { useCallback, useState } from 'react';
import Analytics from './Analytics';
import Diagnostics from './Diagnostics';
import OrbitalDetails from './OrbitalDetails';
import SatelliteControls from './SatelliteControls';
import SatelliteGlobe from './SatelliteGlobe';
import TransmissionTable from './TransmissionTable';
import { getDashboardSnapshot, getOrbits } from './api';
import { formatUtcTime, formatNumber } from './format';
import { usePolling } from './usePolling';
import {
    satellites,
    ISS_NORAD_ID,
    FRAMES_PER_PAGE,
    DEFAULT_HISTORY_HOURS,
    FRAME_POLL_MS,
    ORBIT_POLL_MS
} from './satellites';
import type { Position } from './types';

export default function App() {
    const [selectedSatelliteId, setSelectedSatelliteId] = useState(ISS_NORAD_ID);
    const [visibleSatelliteIds, setVisibleSatelliteIds] = useState(satellites.map(satellite => satellite.id));
    const [positions, setPositions] = useState(false);
    const [historyHours, setHistoryHours] = useState(DEFAULT_HISTORY_HOURS);
    const [filter, setFilter] = useState('all');
    const [expandedFrameId, setExpandedFrameId] = useState<string | null>(null);
    const [page, setPage] = useState(0);
    const [cameraFocusRequest, setCameraFocusRequest] = useState(0);
    const [lighting, setLighting] = useState(true);
    const [selectedPositionReport, setSelectedPositionReport] = useState<Position | null>(null);

    const loadSnapshot = useCallback(() => getDashboardSnapshot(historyHours), [historyHours]);
    const { data: snapshot, error } = usePolling(loadSnapshot, FRAME_POLL_MS);
    const { data: orbits, error: orbitError } = usePolling(getOrbits, ORBIT_POLL_MS);

    function toggleSatellite(id: number, checked: boolean) {
        setVisibleSatelliteIds(previous => {
            if (checked) {
                return previous.includes(id) ? previous : [...previous, id];
            }
            return previous.filter(satelliteId => satelliteId !== id);
        });
    }

    function selectSatellite(id: number) {
        selectFromGlobe(id);
        // A hidden satellite must be visible before the camera can focus on it.
        toggleSatellite(id, true);
        setCameraFocusRequest(previous => previous + 1);
    }

    function closeReport() {
        setSelectedPositionReport(null);
    }

    function selectFromGlobe(id: number) {
        setSelectedSatelliteId(id);
        closeReport();
    }

    function togglePositions(enabled: boolean) {
        setPositions(enabled);
        if (!enabled) {
            closeReport();
        }
    }

    function selectPositionReport(report: Position) {
        if (positions) {
            setSelectedPositionReport(report);
        }
    }

    function inspectReport() {
        if (!selectedPositionReport || !snapshot) {
            return;
        }
        const index = snapshot.observations.findIndex(
            observation => observation.id === String(selectedPositionReport.id)
        );
        if (index < 0) {
            return;
        }
        setFilter('all');
        setPage(Math.floor(index / FRAMES_PER_PAGE));
        setExpandedFrameId(String(selectedPositionReport.id));
        requestAnimationFrame(() => {
            const frame = document.getElementById(`frame-${selectedPositionReport.id}`);
            frame?.scrollIntoView({ block: 'center' });
        });
    }

    return (
        <main>
            <header>
                <h1>LEO Data-Link &amp; Telemetry</h1>
                <span>UTC · SatNOGS / CelesTrak</span>
                <small className="muted">Auto-updating</small>
            </header>
            <div className="workstation">
                <SatelliteControls
                    selected={selectedSatelliteId}
                    visible={visibleSatelliteIds}
                    lighting={lighting}
                    positions={positions}
                    positionCount={snapshot?.positions.length ?? 0}
                    toggleSatellite={toggleSatellite}
                    selectSatellite={selectSatellite}
                    setLighting={setLighting}
                    setPositions={togglePositions}
                />
                <SatelliteGlobe
                    selected={selectedSatelliteId}
                    visible={visibleSatelliteIds}
                    focus={cameraFocusRequest}
                    lighting={lighting}
                    positions={positions ? snapshot?.positions ?? [] : []}
                    onSelect={selectFromGlobe}
                    onReport={selectPositionReport}
                />
                <OrbitalDetails
                    orbits={orbits ?? []}
                    selected={selectedSatelliteId}
                    orbitError={orbitError}
                />
            </div>
            {selectedPositionReport && (
                <section className="report-detail">
                    <h2>APRS report: {selectedPositionReport.sender}</h2>
                    <p>
                        {formatUtcTime(selectedPositionReport.ts)} UTC
                        {' · '}
                        {formatNumber(selectedPositionReport.latitude)}°,
                        {' '}
                        {formatNumber(selectedPositionReport.longitude)}°
                    </p>
                    <p>Packet type: {selectedPositionReport.packet_type ?? '—'}</p>
                    <button onClick={inspectReport}>
                        Inspect transmission
                    </button>
                    <button onClick={closeReport}>
                        Close
                    </button>
                </section>
            )}
            <TransmissionTable
                snapshot={snapshot}
                error={error}
                filter={filter}
                setFilter={setFilter}
                page={page}
                setPage={setPage}
                expanded={expandedFrameId}
                setExpanded={setExpandedFrameId}
            />
            <Analytics snapshot={snapshot} hours={historyHours} setHours={setHistoryHours} />
            <Diagnostics snapshot={snapshot} />
        </main>
    );
}
