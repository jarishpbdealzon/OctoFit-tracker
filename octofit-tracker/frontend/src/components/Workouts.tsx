import { CapabilityCard } from './CapabilityCard.js';
import { getJson } from '../api/client.js';
import { useEffect, useState } from 'react';

type Workout = { title: string; reason: string; focus?: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ suggestions: Workout[] }>(`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`)
      .then((data) => { if (active) setSuggestions(data.suggestions); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load workout suggestions'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns." loading={loading} error={error}>
      {suggestions.length === 0
        ? <p>No workout suggestions found.</p>
        : <ul className="list-group">{suggestions.map((workout, index) => (
          <li className="list-group-item" key={`${workout.title}-${index}`}><strong>{workout.title}</strong>{workout.reason ? ` - ${workout.reason}` : ''}</li>
        ))}</ul>}
    </CapabilityCard>
  );
}
