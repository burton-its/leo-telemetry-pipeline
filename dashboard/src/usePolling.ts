import { useEffect, useState } from 'react';

// Keep the last successful response if a later request fails.
export function usePolling<T>(load: () => Promise<T>, interval: number) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        let busy = false;

        async function refresh() {
            if (busy) {
                return;
            }
            busy = true;
            try {
                const response = await load();
                if (active) {
                    setData(response);
                    setError('');
                }
            } catch (error) {
                if (active) {
                    setError(String(error));
                }
            } finally {
                busy = false;
            }
        }

        void refresh();
        const timer = setInterval(refresh, interval);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [load, interval]);

    return { data, error };
}
