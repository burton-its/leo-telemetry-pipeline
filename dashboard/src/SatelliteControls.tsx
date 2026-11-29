import { satellites, ISS_NORAD_ID } from './satellites';

type SatelliteControlsProps = {
    selected: number;
    visible: number[];
    lighting: boolean;
    positions: boolean;
    positionCount: number;
    toggleSatellite: (id: number, checked: boolean) => void;
    selectSatellite: (id: number) => void;
    setLighting: (enabled: boolean) => void;
    setPositions: (enabled: boolean) => void;
};

export default function SatelliteControls({
    selected,
    visible,
    lighting,
    positions,
    toggleSatellite,
    selectSatellite,
    setLighting,
    setPositions
}: SatelliteControlsProps) {
    return (
        <aside>
            <h2>Satellites</h2>
            {satellites.map(({ id, name, color }) => (
                <div className={'sat ' + (selected === id ? 'selected' : '')} key={id}>
                    <input
                        aria-label={'Show ' + name}
                        type="checkbox"
                        checked={visible.includes(id)}
                        onChange={event => toggleSatellite(id, event.target.checked)}
                    />
                    <button
                        onClick={() => selectSatellite(id)}
                    >
                        <span className="satellite-dot" style={{ background: `var(${color})` }} />
                        {name}
                        <small>{id} · {id === ISS_NORAD_ID ? 'AX.25 / APRS' : 'Orbit only'}</small>
                    </button>
                </div>
            ))}
            <h3>Map layers</h3>
            <label>
                <input
                    type="checkbox"
                    checked={lighting}
                    onChange={event => setLighting(event.target.checked)}
                /> Day/night lighting
            </label>
            <br />
            <label>
                <input
                    type="checkbox"
                    checked={positions}
                    onChange={event => setPositions(event.target.checked)}
                /> APRS sender positions
            </label>
            <p className="muted">
            </p>
        </aside>
    );
}
