import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';

const STATUSES = ['PLANNED', 'ACTIVE', 'MAINTENANCE', 'DEPRECATED'];

function messageFrom(error) {
  return error.response?.data?.error?.message || 'Unable to load service data.';
}

function Pagination({ pagination, onPage }) {
  return (
    <div className="mt-5 flex items-center justify-between text-sm text-slate-400">
      <span>{pagination.total} services</span>
      <div className="flex gap-2">
        <button
          className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40"
          disabled={pagination.page <= 1}
          onClick={() => onPage(pagination.page - 1)}
          type="button"
        >
          Previous
        </button>
        <span className="px-2 py-1">{pagination.page} / {Math.max(pagination.pages, 1)}</span>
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

function ServiceForm({ initial = {}, members, onSubmit, submitLabel }) {
  const [values, setValues] = useState({
    name: initial.name || '',
    description: initial.description || '',
    technologies: (initial.technologies || []).join(', '),
    lifecycleStatus: initial.lifecycleStatus || 'ACTIVE',
    ownerUserIds: (initial.ownerUserIds || []).map((owner) =>
      typeof owner === 'string' ? owner : owner._id || owner.id,
    ),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({
        ...values,
        technologies: values.technologies.split(',').map((value) => value.trim()).filter(Boolean),
      });
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6" onSubmit={submit}>
      <label className="block text-sm">
        Service name
        <input
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
          maxLength={120}
          minLength={2}
          onChange={(event) => setValues({ ...values, name: event.target.value })}
          required
          value={values.name}
        />
      </label>
      <label className="block text-sm">
        Description
        <textarea
          className="mt-1 min-h-24 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
          maxLength={2000}
          onChange={(event) => setValues({ ...values, description: event.target.value })}
          value={values.description}
        />
      </label>
      <label className="block text-sm">
        Technologies <span className="text-slate-500">(comma-separated)</span>
        <input
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
          onChange={(event) => setValues({ ...values, technologies: event.target.value })}
          value={values.technologies}
        />
      </label>
      <label className="block text-sm">
        Lifecycle
        <select
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
          onChange={(event) => setValues({ ...values, lifecycleStatus: event.target.value })}
          value={values.lifecycleStatus}
        >
          {STATUSES.map((status) => <option key={status}>{status}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="text-sm">Service owners</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {members.map((member) => (
            <label className="flex items-center gap-2 text-sm text-slate-300" key={member.id}>
              <input
                checked={values.ownerUserIds.includes(member.id)}
                onChange={(event) => setValues({
                  ...values,
                  ownerUserIds: event.target.checked
                    ? [...values.ownerUserIds, member.id]
                    : values.ownerUserIds.filter((id) => id !== member.id),
                })}
                type="checkbox"
              />
              {member.displayName}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
      <button
        className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50"
        disabled={busy}
        type="submit"
      >
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}

export function ServiceRegistryPage() {
  const { team, teamId } = useOutletContext();
  const [services, setServices] = useState([]);
  const [members, setMembers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async (page = 1) => {
    try {
      const params = new URLSearchParams({ page, limit: pagination.limit, q: query });
      if (status) params.set('lifecycleStatus', status);
      const [{ data }, memberResponse] = await Promise.all([
        api.get(`/teams/${teamId}/services?${params}`),
        api.get(`/teams/${teamId}/members`),
      ]);
      setServices(data.services);
      setPagination(data.pagination);
      setMembers(memberResponse.data.members);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [pagination.limit, query, status, teamId]);

  useEffect(() => { load(1); }, [load]);

  async function createService(values) {
    const { data } = await api.post(`/teams/${teamId}/services`, values);
    setShowCreate(false);
    navigate(`/teams/${teamId}/services/${data.service._id}`);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-cyan-400">{team.name}</p>
          <h1 className="text-3xl font-bold">Service Registry</h1>
          <p className="mt-1 text-slate-400">Services, ownership, technology and lifecycle.</p>
        </div>
        {team.role !== 'VIEWER' && (
          <button
            className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950"
            onClick={() => setShowCreate(!showCreate)}
            type="button"
          >
            {showCreate ? 'Close form' : 'Register service'}
          </button>
        )}
      </div>
      {showCreate && (
        <ServiceForm members={members} onSubmit={createService} submitLabel="Create service" />
      )}
      <div className="flex flex-wrap gap-3">
        <input
          aria-label="Search services"
          className="min-w-60 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search services or technologies"
          value={query}
        />
        <select
          aria-label="Filter by lifecycle"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
          onChange={(event) => setStatus(event.target.value)}
          value={status}
        >
          <option value="">All lifecycle states</option>
          {STATUSES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {services.map((service) => (
          <Link
            className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-cyan-500"
            key={service._id}
            to={`/teams/${teamId}/services/${service._id}`}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold">{service.name}</h2>
              <span className="rounded-full bg-slate-800 px-2 py-1 text-xs">{service.lifecycleStatus}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-slate-400">{service.description || 'No description'}</p>
            <p className="mt-4 text-xs text-cyan-300">{service.technologies.join(' · ') || 'No technologies listed'}</p>
          </Link>
        ))}
        {!services.length && !error && (
          <p className="rounded-xl border border-dashed border-slate-700 p-8 text-slate-400">
            No services match these filters.
          </p>
        )}
      </div>
      <Pagination pagination={pagination} onPage={load} />
    </section>
  );
}

export function ServiceDetailsPage() {
  const { serviceId, teamId } = useParams();
  const { team } = useOutletContext();
  const navigate = useNavigate();
  const [service, setService] = useState(null);
  const [members, setMembers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [serviceResponse, memberResponse, knowledgeResponse] = await Promise.all([
        api.get(`/services/${serviceId}`),
        api.get(`/teams/${teamId}/members`),
        api.get(`/teams/${teamId}/knowledge?serviceId=${serviceId}`),
      ]);
      setService(serviceResponse.data.service);
      setMembers(memberResponse.data.members);
      setDocuments(knowledgeResponse.data.documents);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [serviceId, teamId]);

  useEffect(() => { load(); }, [load]);

  async function save(values) {
    await api.patch(`/services/${serviceId}`, values);
    setEditing(false);
    await load();
  }

  async function remove() {
    if (!window.confirm('Delete this service?')) return;
    try {
      await api.delete(`/services/${serviceId}`);
      navigate(`/teams/${teamId}/services`);
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  if (!service && !error) return <p className="text-slate-400">Loading service…</p>;

  return (
    <section className="space-y-6">
      <Link className="text-sm text-cyan-400 hover:underline" to={`/teams/${teamId}/services`}>
        ← Service Registry
      </Link>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      {service && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-cyan-400">{team.name} / Service</p>
              <h1 className="mt-1 text-3xl font-bold">{service.name}</h1>
              <p className="mt-3 max-w-3xl text-slate-300">{service.description || 'No description'}</p>
            </div>
            {team.role !== 'VIEWER' && (
              <div className="flex gap-2">
                <button className="rounded-lg border border-slate-700 px-4 py-2" onClick={() => setEditing(!editing)} type="button">
                  {editing ? 'Cancel edit' : 'Edit'}
                </button>
                <button className="rounded-lg border border-rose-800 px-4 py-2 text-rose-300" onClick={remove} type="button">
                  Delete
                </button>
              </div>
            )}
          </div>
          {editing && <ServiceForm initial={service} members={members} onSubmit={save} submitLabel="Save changes" />}
          <div className="grid gap-4 md:grid-cols-3">
            <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Lifecycle</p>
              <p className="mt-2 font-semibold">{service.lifecycleStatus}</p>
            </article>
            <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 md:col-span-2">
              <p className="text-sm text-slate-400">Technology</p>
              <p className="mt-2 font-semibold">{service.technologies.join(' · ') || 'Not specified'}</p>
            </article>
          </div>
          <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="font-semibold">Service owners</h2>
            <p className="mt-2 text-sm text-slate-300">
              {service.ownerUserIds.map((owner) => owner.displayName || owner.email || owner).join(', ') || 'Unassigned'}
            </p>
          </article>
          <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Associated knowledge</h2>
              <Link className="text-sm text-cyan-400" to={`/teams/${teamId}/knowledge?serviceId=${serviceId}`}>View library</Link>
            </div>
            <ul className="mt-3 space-y-2">
              {documents.map((document) => (
                <li key={document._id}>
                  <Link className="text-cyan-300 hover:underline" to={`/teams/${teamId}/knowledge/${document._id}`}>
                    {document.title}
                  </Link>
                  <span className="ml-2 text-xs text-slate-500">{document.status}</span>
                </li>
              ))}
              {!documents.length && <li className="text-sm text-slate-500">No linked documents.</li>}
            </ul>
          </article>
        </>
      )}
    </section>
  );
}
