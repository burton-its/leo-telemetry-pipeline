import { Fragment } from 'react';
import Inspector from './Inspector';
import { formatUtcTime, getDecodedContents } from './format';
import { FRAMES_PER_PAGE } from './satellites';
import type { DashboardSnapshot } from './types';

type TransmissionTableProps = {
    snapshot: DashboardSnapshot | null;
    error: string;
    filter: string;
    setFilter: (filter: string) => void;
    page: number;
    setPage: React.Dispatch<React.SetStateAction<number>>;
    expanded: string | null;
    setExpanded: (id: string | null) => void;
};

export default function TransmissionTable({
    snapshot,
    error,
    filter,
    setFilter,
    page,
    setPage,
    expanded,
    setExpanded
}: TransmissionTableProps) {
    const filteredFrames = (snapshot?.observations ?? []).filter(observation =>
        filter === 'all' || observation.parseStatus === filter
        || observation.packetType === filter
    );

    function toggleFrame(id: string) {
        setExpanded(expanded === id ? null : id);
    }

    const firstFrame = page * FRAMES_PER_PAGE;
    const displayedFrames = filteredFrames.slice(firstFrame, firstFrame + FRAMES_PER_PAGE);
    const knownPacketTypes = (snapshot?.packetTypes ?? []).filter(packet => packet.packet_type);
    const pageCount = Math.max(1, Math.ceil(filteredFrames.length / FRAMES_PER_PAGE));

    return (
        <section className="communications">
            <div className="section-heading">
                <h2>ISS received transmissions</h2>
                <span>AX.25 / APRS · {filteredFrames.length} matching frames</span>
                <select
                    aria-label="Filter stored frames"
                    value={filter}
                    onChange={event => {
                        setFilter(event.target.value);
                        setPage(0);
                    }}
                >
                    <option value="all">All frames</option>
                    <option value="parsed">Parsed AX.25</option>
                    <option value="error">Rejected</option>
                    {knownPacketTypes.map(packet => (
                        <option
                            key={packet.packet_type}
                            value={packet.packet_type ?? ''}
                        >
                            {packet.packet_type}
                        </option>
                    ))}
                </select>
            </div>
            {error && (
                <p className="error">{error} — previously loaded data may be stale.</p>
            )}
            {snapshot && !snapshot.databaseReady && (
                <p>Waiting for processed-frame database.</p>
            )}
            <div className="table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th>Reception (UTC)</th>
                            <th>Source</th>
                            <th>Destination</th>
                            <th>Packet type</th>
                            <th>Decoded contents</th>
                            <th>Receiver</th>
                            <th>Result</th>
                        </tr>
                    </thead>
                    <tbody>
                        {displayedFrames.map(observation => {
                            const rejected = observation.parseStatus === 'error';
                            const isExpanded = expanded === observation.id;
                            const payload = rejected ? observation.error : getDecodedContents(observation);
                            const result = rejected ? 'Rejected' : 'Parsed';
                            const resultClass = rejected ? 'error' : 'ok';

                            return (
                                <Fragment key={observation.id}>
                                    <tr id={`frame-${observation.id}`}>
                                        <td className="monospace">
                                            <button
                                                className="link"
                                                onClick={() => toggleFrame(observation.id)}
                                                aria-expanded={isExpanded}
                                            >
                                                {isExpanded ? '−' : '+'} {formatUtcTime(observation.timestamp)}
                                            </button>
                                        </td>
                                        <td>{observation.fields.src ?? '—'}</td>
                                        <td>{observation.fields.dest ?? '—'}</td>
                                        <td>{observation.packetType ?? '—'}</td>
                                        <td className="payload">{payload}</td>
                                        <td>{observation.station}</td>
                                        <td className={resultClass}>{result}</td>
                                    </tr>
                                    {isExpanded && (
                                        <tr>
                                            <td colSpan={7}>
                                                <Inspector observation={observation} />
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                        {!filteredFrames.length && (
                            <tr>
                                <td colSpan={7}>No matching processed frames.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <div className="pagination">
                <button
                    disabled={page === 0}
                    onClick={() => setPage(previous => previous - 1)}
                >
                    Previous
                </button>
                <span>Page {page + 1} of {pageCount}</span>
                <button
                    disabled={(page + 1) * FRAMES_PER_PAGE >= filteredFrames.length}
                    onClick={() => setPage(previous => previous + 1)}
                >
                    Next
                </button>
            </div>
        </section>
    );
}
