import { formatUtcTime } from './format';
import type { DashboardSnapshot } from './types';

const BAR_MAX_HEIGHT = 100;

type AnalyticsProps = {
    snapshot: DashboardSnapshot | null;
    hours: number;
    setHours: (hours: number) => void;
};

export default function Analytics({
    snapshot,
    hours,
    setHours
}: AnalyticsProps) {
    const chart = snapshot?.reception ?? [];
    const axisStep = Math.max(1, Math.ceil(chart.length / 5));
    const displayedHours = snapshot?.historyHours ?? hours;
    const maxCount = Math.max(1, ...chart.map(bucket => bucket.count));
    const health = snapshot?.databaseReady ? snapshot.health : null;
    let binLabel = '1 day';
    if (displayedHours === 6) {
        binLabel = '30 min';
    } else if (displayedHours === 24) {
        binLabel = '1 hour';
    }

    function axisLabel(timestamp: string) {
        const formattedTime = formatUtcTime(timestamp);
        return displayedHours <= 24 ? formattedTime.slice(11, 16) : formattedTime.slice(5, 10);
    }

    function showAxisLabel(index: number): boolean {
        const lastIndex = chart.length - 1;
        return index === 0 || index === lastIndex ||
            (index % axisStep === 0 && index < lastIndex - 1);
    }

    return (
        <div className="analytics">
            <section>
                <div className="section-heading">
                    <h2>Reception history</h2>
                    <select
                        aria-label="Reception history range"
                        value={hours}
                        onChange={event => setHours(Number(event.target.value))}
                    >
                        <option value={6}>6 hours</option>
                        <option value={24}>24 hours</option>
                        <option value={168}>7 days</option>
                        <option value={720}>30 days</option>
                    </select>
                </div>
                <p className="muted">Processed frames by reception time · {binLabel} per bin</p>
                {snapshot && displayedHours !== hours && (
                    <p className="muted">Showing the previous range until new data arrives.</p>
                )}
                {health ? (
                    <>
                        <div className="chart">
                            {chart.map(bucket => (
                                <div
                                    key={bucket.end}
                                    title={formatBucketTooltip(bucket)}
                                    className="chart-cell"
                                >
                                    <span>{bucket.count || ''}</span>
                                    <div
                                        className="bar"
                                        style={{ height: `${bucket.count / maxCount * BAR_MAX_HEIGHT}px` }}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="axis">
                            {chart.map((bucket, index) => (
                                <span className="axis-cell" key={bucket.end}>
                                    {showAxisLabel(index) && axisLabel(bucket.end)}
                                </span>
                            ))}
                        </div>
                        {!chart.some(bucket => bucket.count) && (
                            <p>No processed frames in this interval.</p>
                        )}
                    </>
                ) : (
                    <p>Data unavailable.</p>
                )}
            </section>
            <section>
                <h2>Decoded packet types</h2>
                <table>
                    <tbody>
                        {snapshot?.packetTypes.map(packet => (
                            <tr key={packet.packet_type}>
                                <td>{packet.packet_type ?? 'Unknown'}</td>
                                <td className="monospace">{packet.n}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <p className="muted">
                </p>
            </section>
        </div>
    );
}

function formatBucketTooltip(bucket: DashboardSnapshot['reception'][number]): string {
    const start = formatUtcTime(bucket.start);
    const end = formatUtcTime(bucket.end);
    return `${start} – ${end} UTC: ${bucket.count}`;
}
