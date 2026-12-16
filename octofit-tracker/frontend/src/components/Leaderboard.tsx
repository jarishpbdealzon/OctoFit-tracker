import { CapabilityCard } from './CapabilityCard.js';
import { getJson } from '../api/client.js';
import { useEffect, useState } from 'react';

type Entry = { teamName: string; totalPoints: number; rank: number };

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ leaderboard: Entry[] }>('/api/leaderboard')
      .then((data) => { if (active) setLeaderboard(data.leaderboard); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load leaderboard'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <CapabilityCard title="Leaderboard" description="Compare team point totals." loading={loading} error={error}>
      {leaderboard.length === 0
        ? <p>No rankings or scores found.</p>
        : <ol className="list-group list-group-numbered">{leaderboard.map((entry) => (
          <li className="list-group-item" key={entry.teamName}>{entry.teamName} - {entry.totalPoints} points</li>
        ))}</ol>}
    </CapabilityCard>
  );
}
