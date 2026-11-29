import { useEffect, useRef } from 'react';
import { satellites } from './satellites';
import type { Position } from './types';

type SatelliteGlobeProps = {
    selected: number;
    visible: number[];
    focus: number;
    lighting: boolean;
    positions: Position[];
    onSelect: (id: number) => void;
    onReport: (report: Position) => void;
};

export default function SatelliteGlobe({
    selected,
    visible,
    focus,
    lighting,
    positions,
    onSelect,
    onReport
}: SatelliteGlobeProps) {
    const globe = useRef<HTMLIFrameElement>(null);
    // Cesium runs in a separate iframe. Only accept messages from that frame.
    function syncGlobe() {
        const colors: Record<number, string> = {};
        const styles = getComputedStyle(document.documentElement);
        for (const satellite of satellites) {
            colors[satellite.id] = styles.getPropertyValue(satellite.color).trim();
        }
        globe.current?.contentWindow?.postMessage({
            type: 'leo-settings',
            selected,
            visible,
            focus,
            lighting,
            colors,
            positions,
        }, window.location.origin);
    }
    useEffect(syncGlobe, [selected, visible, positions, focus, lighting]);
    useEffect(() => {
        function receive(event: MessageEvent) {
            if (event.origin !== window.location.origin ||
                event.source !== globe.current?.contentWindow) {
                return;
            }
            const knownSatellite = satellites.some(satellite => satellite.id === event.data?.id);
            if (event.data?.type === 'leo-selected' && knownSatellite) {
                onSelect(event.data.id);
            }
            if (event.data?.type === 'leo-report') {
                onReport(event.data.report);
            }
        }
        window.addEventListener('message', receive);
        return () => window.removeEventListener('message', receive);
    }, [onSelect, onReport]);
    return (
        <iframe
            ref={globe}
            onLoad={syncGlobe}
            className="globe"
            src="/globe/"
            title="Satellite orbital tracking"
        />
    );
}
