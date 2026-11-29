import { Fragment } from 'react';
import type { DashboardSnapshot } from './types';
import { formatUtcTime } from './format';

export default function Diagnostics({ snapshot }: { snapshot: DashboardSnapshot | null }) {
    const health = snapshot?.databaseReady ? snapshot.health : null;
    return (
        <details className="diagnostics">
            <summary>Data-link and pipeline diagnostics</summary>
            <p>
                Raw archive: {snapshot?.diagnostics.rawFrames ?? '—'}
                {' · '}Processed: {health?.total ?? '—'}
                {' · '}Parsed: {health?.decoded ?? '—'}
                {' · '}Rejected: {health?.rejected ?? '—'}
                {' · '}Pending: {snapshot?.diagnostics.pendingFrames ?? '—'}
                {' · '}Known receiver IDs: {health?.stations ?? '—'}
            </p>
            <p>
                Last processed reception: {formatUtcTime(health?.lastSeen)}
                {' · '}Database read: {formatUtcTime(snapshot?.updatedAt)}
            </p>
            <h3>Latest ingestion run</h3>
            <dl>
                {Object.entries(snapshot?.diagnostics.lastRun ?? {}).map(([key, value]) => (
                    <Fragment key={key}>
                        <dt>{key.replaceAll('_', ' ')}</dt>
                        <dd>{String(value ?? '—')}</dd>
                    </Fragment>
                ))}
            </dl>
        </details>
    );
}
