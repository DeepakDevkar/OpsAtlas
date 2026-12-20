import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const ITEM_STATUSES = ['OPEN', 'IN_PROGRESS', 'BLOCKED', 'DONE'];

function messageFrom(error) {
  return error.response?.data?.error?.message || 'Unable to load handover data.';
}

function localDateTime(value) {
  const date = value ? new Date(value) : new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function Pagination({ pagination, onPage }) {
  return (
    <div className="mt-5 flex items-center justify-between text-sm text-slate-400">
      <span>{pagination.total} handovers</span>
      <div className="flex items-center gap-2">
        <button
          className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40"
          disabled={pagination.page <= 1}
          onClick={() => onPage(pagination.page - 1)}
          type="button"
        >
          Previous
        </button>
        <span>{pagination.page} / {Math.max(pagination.pages, 1)}</span>
        <button
          className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40"
          disabled={pagination.page >= pagination.pages}
          onClick={() => onPage(pagination.page + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function HandoverListPage() {
  const { team, teamId } = useOutletContext();
  const [handovers, setHandovers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async (page = 1) => {
    try {
      const params = new URLSearchParams({ page, limit: pagination.limit, q: query });
      if (status) params.set('status', status);
      const { data } = await api.get(`/teams/${teamId}/handovers?${params}`);
      setHandovers(data.handovers);
      setPagination(data.pagination);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [pagination.limit, query, status, teamId]);

  useEffect(() => { load(1); }, [load]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-cyan-400">{team.name}</p>
          <h1 className="mt-1 text-3xl font-bold">Operational Handovers</h1>
          <p className="mt-1 text-slate-400">Transfer service context, open work and ownership.</p>
        </div>
        {team.role !== 'VIEWER' && (
          <button
            className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950"
            onClick={() => navigate(`/teams/${teamId}/handovers/new`)}
            type="button"
          >
            Create handover
          </button>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_200px]">
        <input
          aria-label="Search handovers"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search handovers"
          value={query}
        />
        {team.role !== 'VIEWER' && (
          <select
            aria-label="Filter handover status"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
            onChange={(event) => setStatus(event.target.value)}
            value={status}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
          </select>
        )}
      </div>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      <div className="space-y-3">
        {handovers.map((handover) => (
          <Link
            className="block rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-cyan-500"
            key={handover._id}
            to={`/teams/${teamId}/handovers/${handover._id}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{handover.title}</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {handover.serviceId?.name} · {handover.fromUserId?.displayName} → {handover.toUserId?.displayName}
                </p>
              </div>
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs">{handover.status}</span>
            </div>
            <p className="mt-3 text-sm text-slate-400">{handover.summary || 'No summary provided.'}</p>
            <p className="mt-3 text-xs text-slate-500">
              {new Date(handover.periodStart).toLocaleString()} — {new Date(handover.periodEnd).toLocaleString()}
            </p>
          </Link>
        ))}
        {!handovers.length && !error && (
          <p className="rounded-xl border border-dashed border-slate-700 p-8 text-slate-400">
            No handovers match these filters.
          </p>
        )}
      </div>
      <Pagination pagination={pagination} onPage={load} />
    </section>
  );
}

export function HandoverEditorPage() {
  const { handoverId, teamId } = useParams();
  const { team } = useOutletContext();
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [services, setServices] = useState([]);
  const [values, setValues] = useState({
    serviceId: '',
    fromUserId: '',
    toUserId: '',
    title: '',
    summary: '',
    periodStart: localDateTime(),
    periodEnd: localDateTime(Date.now() + 24 * 60 * 60 * 1000),
    operationalNotes: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [memberResponse, serviceResponse, handoverResponse] = await Promise.all([
          api.get(`/teams/${teamId}/members`),
          api.get(`/teams/${teamId}/services?limit=50`),
          handoverId ? api.get(`/handovers/${handoverId}`) : Promise.resolve(null),
        ]);
        setMembers(memberResponse.data.members);
        setServices(serviceResponse.data.services);
        if (handoverResponse) {
          const item = handoverResponse.data.handover;
          if (item.status !== 'draft') {
            setError('Only draft handovers can be edited.');
            return;
          }
          setValues({
            serviceId: item.serviceId?._id || item.serviceId || '',
            fromUserId: item.fromUserId?._id || item.fromUserId || '',
            toUserId: item.toUserId?._id || item.toUserId || '',
            title: item.title,
            summary: item.summary,
            periodStart: localDateTime(item.periodStart),
            periodEnd: localDateTime(item.periodEnd),
            operationalNotes: item.operationalNotes,
          });
        }
      } catch (requestError) {
        setError(messageFrom(requestError));
      }
    }
    load();
  }, [handoverId, teamId]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...values,
        periodStart: new Date(values.periodStart).toISOString(),
        periodEnd: new Date(values.periodEnd).toISOString(),
      };
      const response = handoverId
        ? await api.patch(`/handovers/${handoverId}`, payload)
        : await api.post(`/teams/${teamId}/handovers`, payload);
      navigate(`/teams/${teamId}/handovers/${response.data.handover._id}`);
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setSaving(false);
    }
  }

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  if (team.role === 'VIEWER') return <p className="text-slate-400">You do not have permission to create handovers.</p>;

  return (
    <section className="space-y-6">
      <div>
        <Link className="text-sm text-cyan-400 hover:underline" to={`/teams/${teamId}/handovers`}>← Handovers</Link>
        <h1 className="mt-3 text-3xl font-bold">{handoverId ? 'Edit draft handover' : 'Create Handover'}</h1>
        <p className="mt-1 text-slate-400">Draft handovers are visible to team editors and owners.</p>
      </div>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      <form className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-6" onSubmit={submit}>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block text-sm">
            Service
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('serviceId', event.target.value)}
              required
              value={values.serviceId}
            >
              <option value="">Select a service</option>
              {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            Outgoing engineer
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('fromUserId', event.target.value)}
              required
              value={values.fromUserId}
            >
              <option value="">Select outgoing engineer</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            Incoming engineer
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('toUserId', event.target.value)}
              required
              value={values.toUserId}
            >
              <option value="">Select incoming engineer</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Handover title
          <input
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            maxLength={200}
            minLength={2}
            onChange={(event) => update('title', event.target.value)}
            required
            value={values.title}
          />
        </label>
        <label className="block text-sm">
          Summary
          <textarea
            className="mt-1 min-h-24 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            maxLength={3000}
            onChange={(event) => update('summary', event.target.value)}
            value={values.summary}
          />
        </label>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm">
            Period start
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('periodStart', event.target.value)}
              required
              type="datetime-local"
              value={values.periodStart}
            />
          </label>
          <label className="block text-sm">
            Period end
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('periodEnd', event.target.value)}
              required
              type="datetime-local"
              value={values.periodEnd}
            />
          </label>
        </div>
        <label className="block text-sm">
          Operational notes
          <textarea
            className="mt-1 min-h-48 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            maxLength={50000}
            onChange={(event) => update('operationalNotes', event.target.value)}
            value={values.operationalNotes}
          />
        </label>
        <button className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50" disabled={saving}>
          {saving ? 'Saving…' : 'Save draft'}
        </button>
      </form>
    </section>
  );
}

function Checklist({ teamId, team, handover, items, members, runbooks, reload }) {
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    title: '',
    details: '',
    ownerUserId: '',
    priority: 'MEDIUM',
    dueAt: localDateTime(Date.now() + 24 * 60 * 60 * 1000),
    knowledgeItemId: '',
  });
  const canEdit = team.role !== 'VIEWER' && handover.status !== 'closed';

  async function createItem(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post(`/handovers/${handover._id}/items`, {
        ...form,
        dueAt: new Date(form.dueAt).toISOString(),
        knowledgeItemId: form.knowledgeItemId || null,
      });
      setForm({ title: '', details: '', ownerUserId: '', priority: 'MEDIUM', dueAt: localDateTime(Date.now() + 86400000), knowledgeItemId: '' });
      await reload();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  async function updateItem(itemId, changes) {
    setError('');
    try {
      await api.patch(`/handover-items/${itemId}`, changes);
      await reload();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <h2 className="text-xl font-semibold">Handover Checklist</h2>
      {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
      <div className="space-y-3">
        {items.map((item) => (
          <article className="rounded-lg border border-slate-800 bg-slate-950 p-4" key={item._id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-400">{item.details}</p>
              </div>
              <span className="text-xs text-slate-500">Due {new Date(item.dueAt).toLocaleString()}</span>
            </div>
            {item.knowledgeItemId && (
              <Link className="mt-2 inline-block text-sm text-cyan-300 hover:underline" to={`/teams/${teamId}/knowledge/${item.knowledgeItemId._id}`}>
                Runbook: {item.knowledgeItemId.title}
              </Link>
            )}
            {canEdit && (
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <select
                  aria-label={`Status for ${item.title}`}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm"
                  onChange={(event) => updateItem(item._id, { status: event.target.value })}
                  value={item.status}
                >
                  {ITEM_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
                <select
                  aria-label={`Priority for ${item.title}`}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm"
                  onChange={(event) => updateItem(item._id, { priority: event.target.value })}
                  value={item.priority}
                >
                  {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                </select>
                <select
                  aria-label={`Assignee for ${item.title}`}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm"
                  onChange={(event) => updateItem(item._id, { ownerUserId: event.target.value })}
                  value={item.ownerUserId?._id || item.ownerUserId}
                >
                  {members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
                </select>
              </div>
            )}
            {!canEdit && (
              <p className="mt-3 text-xs text-slate-500">
                {item.status} · {item.priority} · {item.ownerUserId?.displayName}
              </p>
            )}
          </article>
        ))}
        {!items.length && <p className="text-sm text-slate-500">No checklist items yet.</p>}
      </div>
      {canEdit && (
        <form className="space-y-3 border-t border-slate-800 pt-5" onSubmit={createItem}>
          <h3 className="font-semibold">Add checklist item</h3>
          <input
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            maxLength={200}
            minLength={2}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Action item"
            required
            value={form.title}
          />
          <textarea
            className="min-h-20 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            maxLength={3000}
            onChange={(event) => setForm({ ...form, details: event.target.value })}
            placeholder="Details"
            value={form.details}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <select
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => setForm({ ...form, ownerUserId: event.target.value })}
              required
              value={form.ownerUserId}
            >
              <option value="">Assign responsible engineer</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
            </select>
            <select
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => setForm({ ...form, priority: event.target.value })}
              value={form.priority}
            >
              {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
            </select>
            <input
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => setForm({ ...form, dueAt: event.target.value })}
              required
              type="datetime-local"
              value={form.dueAt}
            />
            <select
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => setForm({ ...form, knowledgeItemId: event.target.value })}
              value={form.knowledgeItemId}
            >
              <option value="">No linked runbook</option>
              {runbooks.map((runbook) => (
                <option key={runbook._id} value={runbook._id}>{runbook.title}</option>
              ))}
            </select>
          </div>
          <button className="rounded-lg border border-slate-700 px-4 py-2 font-semibold">Add item</button>
        </form>
      )}
    </section>
  );
}

export function HandoverDetailsPage() {
  const { handoverId, teamId } = useParams();
  const { team, user } = useOutletContext();
  const navigate = useNavigate();
  const [handover, setHandover] = useState(null);
  const [items, setItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [runbooks, setRunbooks] = useState([]);
  const [acknowledgments, setAcknowledgments] = useState([]);
  const [events, setEvents] = useState([]);
  const [ackNote, setAckNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const requests = [
        api.get(`/handovers/${handoverId}`),
        api.get(`/handovers/${handoverId}/items`),
        api.get(`/teams/${teamId}/members`),
        api.get(`/teams/${teamId}/knowledge?kind=runbook&status=published&limit=50`),
        api.get(`/handovers/${handoverId}/acknowledgments`),
      ];
      if (team.role === 'OWNER') {
        requests.push(api.get(`/teams/${teamId}/audit-events?handoverId=${handoverId}&limit=50`));
      }
      const responses = await Promise.all(requests);
      setHandover(responses[0].data.handover);
      setItems(responses[1].data.items);
      setMembers(responses[2].data.members);
      setRunbooks(responses[3].data.documents);
      setAcknowledgments(responses[4].data.acknowledgments);
      setEvents(responses[5]?.data.events || []);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [handoverId, team.role, teamId]);

  useEffect(() => { load(); }, [load]);

  async function transition(action) {
    setError('');
    setNotice('');
    try {
      await api.post(`/handovers/${handoverId}/${action}`);
      setNotice(action === 'publish' ? 'Handover published.' : 'Handover closed.');
      await load();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  async function acknowledge() {
    setError('');
    setNotice('');
    try {
      await api.post(`/handovers/${handoverId}/acknowledgments`, { note: ackNote });
      setAckNote('');
      setNotice('Handover acknowledged.');
      await load();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  if (!handover) return <section>{error ? <p className="text-rose-300" role="alert">{error}</p> : <p className="text-slate-400">Loading handover…</p>}</section>;

  const isIncomingEngineer = (handover.toUserId?._id || handover.toUserId) === user.id;
  const hasAcknowledged = acknowledgments.some(
    (acknowledgment) => (acknowledgment.userId?._id || acknowledgment.userId) === user.id,
  );
  const canManage = team.role !== 'VIEWER';

  return (
    <section className="space-y-6">
      <div>
        <Link className="text-sm text-cyan-400 hover:underline" to={`/teams/${teamId}/handovers`}>← Handovers</Link>
        {error && <p className="mt-4 rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
        {notice && <p className="mt-4 rounded-lg bg-emerald-950 p-3 text-emerald-200" role="status">{notice}</p>}
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-cyan-400">{handover.serviceId?.name} · {handover.status}</p>
            <h1 className="mt-1 text-3xl font-bold">{handover.title}</h1>
            <p className="mt-2 text-slate-300">{handover.summary}</p>
          </div>
          {canManage && handover.status === 'draft' && (
            <div className="flex gap-2">
              <button
                className="rounded-lg border border-slate-700 px-4 py-2"
                onClick={() => navigate(`/teams/${teamId}/handovers/${handoverId}/edit`)}
                type="button"
              >
                Edit draft
              </button>
              <button className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950" onClick={() => transition('publish')} type="button">
                Publish
              </button>
            </div>
          )}
          {canManage && handover.status === 'published' && (
            <button className="rounded-lg border border-slate-700 px-4 py-2" onClick={() => transition('close')} type="button">
              Close handover
            </button>
          )}
        </div>
        <div className="mt-5 grid gap-4 border-t border-slate-800 pt-5 md:grid-cols-3">
          <div><p className="text-xs uppercase text-slate-500">Outgoing engineer</p><p className="mt-1">{handover.fromUserId?.displayName}</p></div>
          <div><p className="text-xs uppercase text-slate-500">Incoming engineer</p><p className="mt-1">{handover.toUserId?.displayName}</p></div>
          <div><p className="text-xs uppercase text-slate-500">Handover period</p><p className="mt-1 text-sm">{new Date(handover.periodStart).toLocaleString()} – {new Date(handover.periodEnd).toLocaleString()}</p></div>
        </div>
        {handover.operationalNotes && (
          <div className="mt-5 border-t border-slate-800 pt-5">
            <h2 className="font-semibold">Operational notes</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{handover.operationalNotes}</p>
          </div>
        )}
      </div>
      {handover.status !== 'draft' && (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-xl font-semibold">Incoming engineer acknowledgment</h2>
          {hasAcknowledged ? (
            <p className="mt-3 text-emerald-300">
              Acknowledged {new Date(acknowledgments.find(
                (ack) => (ack.userId?._id || ack.userId) === user.id,
              ).acknowledgedAt).toLocaleString()}
            </p>
          ) : isIncomingEngineer && handover.status === 'published' ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-slate-400">You are the designated incoming engineer.</p>
              <textarea
                className="min-h-20 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
                maxLength={1000}
                onChange={(event) => setAckNote(event.target.value)}
                placeholder="Optional acknowledgment note"
                value={ackNote}
              />
              <button className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950" onClick={acknowledge} type="button">
                Acknowledge handover
              </button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-400">
              {handover.status === 'closed'
                ? 'This handover is closed.'
                : 'Acknowledgment is available only to the designated incoming engineer.'}
            </p>
          )}
        </section>
      )}
      <Checklist
        handover={handover}
        items={items}
        members={members}
        reload={load}
        runbooks={runbooks}
        team={team}
        teamId={teamId}
      />
      {team.role === 'OWNER' && (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-xl font-semibold">Audit Activity</h2>
          <ul className="mt-4 space-y-3">
            {events.map((event) => (
              <li className="border-l-2 border-cyan-500 pl-4" key={event._id}>
                <p className="text-sm font-medium">{event.action.replaceAll('_', ' ')}</p>
                <p className="text-xs text-slate-400">
                  {event.actorUserId?.displayName} · {new Date(event.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
            {!events.length && <li className="text-sm text-slate-500">No activity recorded yet.</li>}
          </ul>
        </section>
      )}
    </section>
  );
}
