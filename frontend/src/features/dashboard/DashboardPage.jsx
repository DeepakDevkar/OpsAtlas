import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../../lib/api.js';

function messageFrom(error) {
  return error.response?.data?.error?.message || 'Dashboard data is unavailable.';
}

export function DashboardPage() {
  const { team, teamId } = useOutletContext();
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/teams/${teamId}/dashboard`)
      .then(({ data }) => {
        setDashboard(data);
        setError('');
      })
      .catch((requestError) => setError(messageFrom(requestError)));
  }, [teamId]);

  return (
    <section className="space-y-7">
      <div>
        <p className="text-sm text-cyan-400">{team.name}</p>
        <h1 className="mt-1 text-3xl font-bold">Operations overview</h1>
        <p className="mt-2 text-slate-400">Current service and engineering knowledge activity.</p>
      </div>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      {dashboard ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ['Total services', dashboard.totals.services, 'services'],
              ['Published runbooks', dashboard.totals.publishedRunbooks, 'knowledge'],
              ['Draft documents', dashboard.totals.draftDocuments, 'knowledge?status=draft'],
            ].map(([label, total, destination]) => (
              <Link
                className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-cyan-500"
                key={label}
                to={`/teams/${teamId}/${destination}`}
              >
                <p className="text-sm text-slate-400">{label}</p>
                <p className="mt-3 text-3xl font-bold">{total}</p>
              </Link>
            ))}
          </div>
          <article className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Recently updated knowledge</h2>
              <Link className="text-sm text-cyan-400 hover:underline" to={`/teams/${teamId}/knowledge`}>
                Runbook library
              </Link>
            </div>
            <ul className="mt-4 divide-y divide-slate-800">
              {dashboard.recentKnowledge.map((item) => (
                <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={item._id}>
                  <Link className="font-medium text-cyan-300 hover:underline" to={`/teams/${teamId}/knowledge/${item._id}`}>
                    {item.title}
                  </Link>
                  <span className="text-sm text-slate-400">
                    {item.kind} · {item.status} · {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </li>
              ))}
              {!dashboard.recentKnowledge.length && (
                <li className="py-5 text-sm text-slate-500">No knowledge documents have been created yet.</li>
              )}
            </ul>
          </article>
        </>
      ) : !error ? <p className="text-slate-400">Loading dashboard…</p> : null}
    </section>
  );
}
