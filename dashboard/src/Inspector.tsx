import type { Observation } from './types';

export default function Inspector({ observation }: {
    observation: Observation;
}) {
    const fields = observation.fields;
    const ax25Status = observation.parseStatus === 'parsed'
        ? 'UI frame parsed'
        : (observation.error ?? 'Rejected');

    return (
        <div className="inspector">
            <section>
                <h3>Original frame</h3>
                <pre>{observation.frameHex.match(/.{1,2}/g)?.join(' ')}</pre>
                <p>{observation.frameHex.length / 2} bytes · Receiver ID {observation.stationId ?? 'unknown'}</p>
                <h3>Data-link validation</h3>
                <p>AX.25: {ax25Status}</p>
                <p>CRC-16: {getCrcStatus(observation)}</p>
                <p>
                    Frame synchronization and bit destuffing: not independently verifiable from these logs.
                </p>
            </section>
            <section>
                <h3>Decoded payload</h3>
                <dl>
                    <dt>Source</dt>
                    <dd>{fields.src ?? '—'}</dd>
                    <dt>Destination</dt>
                    <dd>{fields.dest ?? '—'}</dd>
                    <dt>Routing path</dt>
                    <dd>{fields.path?.join(', ') || '—'}</dd>
                    <dt>PID</dt>
                    <dd>{fields.pid == null ? '—' : '0x' + fields.pid.toString(16)}</dd>
                    <dt>Payload length</dt>
                    <dd>{fields.info_len ?? '—'} bytes</dd>
                    <dt>APRS</dt>
                    <dd>{fields.aprs ? 'Parsed' : 'Not decoded'}</dd>
                </dl>
                <pre>{fields.info ?? 'No decoded payload'}</pre>
                <details>
                    <summary>All decoded fields</summary>
                    <pre>{JSON.stringify(fields, null, 2)}</pre>
                </details>
            </section>
        </div>
    );
}

function getCrcStatus(observation: Observation): string {
    if (observation.crcOk == null) {
        return 'Not verified (ISS FCS stripped)';
    }
    return observation.crcOk ? 'Passed' : 'Failed';
}
