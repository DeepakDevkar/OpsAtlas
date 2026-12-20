import { useCallback, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import {
  Link,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { api } from '../../lib/api.js';

const KINDS = ['runbook', 'guide', 'decision', 'troubleshooting', 'sop'];

function messageFrom(error) {
  return error.response?.data?.error?.message || 'Unable to load knowledge data.';
}

function Pagination({ pagination, onPage }) {
  return (
    <div className="mt-5 flex items-center justify-between text-sm text-slate-400">
      <span>{pagination.total} documents</span>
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

export function RunbookLibraryPage() {
  const { team, teamId } = useOutletContext();
  const [searchParams] = useSearchParams();
  const serviceId = searchParams.get('serviceId') || '';
  const [documents, setDocuments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async (page = 1) => {
    try {
      const params = new URLSearchParams({ page, limit: pagination.limit, q: query });
      if (kind) params.set('kind', kind);
      if (status) params.set('status', status);
      if (serviceId) params.set('serviceId', serviceId);

      const endpoint = query.trim() && status !== 'draft'
        ? `/teams/${teamId}/search?${params}`
        : `/teams/${teamId}/knowledge?${params}`;
      const { data } = await api.get(endpoint);
      setDocuments(data.documents);
      setPagination(data.pagination);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [kind, pagination.limit, query, serviceId, status, teamId]);

  useEffect(() => { load(1); }, [load]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-cyan-400">{team.name}</p>
          <h1 className="mt-1 text-3xl font-bold">Runbook Library</h1>
          <p className="mt-1 text-slate-400">Technical documents, procedures and service runbooks.</p>
        </div>
        {team.role !== 'VIEWER' && (
          <button
            className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950"
            onClick={() => navigate(`/teams/${teamId}/knowledge/new`)}
            type="button"
          >
            New document
          </button>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_180px_170px]">
        <input
          aria-label="Search published knowledge"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search published knowledge"
          value={query}
        />
        <select
          aria-label="Filter by kind"
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
          onChange={(event) => setKind(event.target.value)}
          value={kind}
        >
          <option value="">All document types</option>
          {KINDS.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        {team.role !== 'VIEWER' && (
          <select
            aria-label="Filter by publication status"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
            onChange={(event) => setStatus(event.target.value)}
            value={status}
          >
            <option value="">All statuses</option>
            <option value="draft">Drafts</option>
            <option value="published">Published</option>
          </select>
        )}
      </div>
      {serviceId && (
        <p className="text-sm text-slate-400">
          Showing knowledge linked to a service. <Link className="text-cyan-400" to={`/teams/${teamId}/knowledge`}>Clear filter</Link>
        </p>
      )}
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      <div className="space-y-3">
        {documents.map((document) => (
          <Link
            className="block rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-cyan-500"
            key={document._id}
            to={`/teams/${teamId}/knowledge/${document._id}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{document.title}</h2>
              <div className="flex gap-2 text-xs">
                <span className="rounded-full bg-slate-800 px-2 py-1">{document.kind}</span>
                <span className="rounded-full bg-slate-800 px-2 py-1">{document.status}</span>
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-400">{document.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {document.tags.map((tag) => (
                <span className="rounded bg-cyan-950 px-2 py-1 text-xs text-cyan-200" key={tag}>{tag}</span>
              ))}
              {document.serviceId && (
                <span className="text-xs text-slate-500">Service: {document.serviceId.name}</span>
              )}
            </div>
          </Link>
        ))}
        {!documents.length && !error && (
          <p className="rounded-xl border border-dashed border-slate-700 p-8 text-slate-400">
            No documents match these filters.
          </p>
        )}
      </div>
      <Pagination pagination={pagination} onPage={load} />
    </section>
  );
}

export function KnowledgeEditorPage() {
  const { knowledgeId, teamId } = useParams();
  const { team } = useOutletContext();
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [values, setValues] = useState({
    title: '',
    description: '',
    kind: 'runbook',
    bodyMarkdown: '',
    tags: '',
    serviceId: '',
    expectedRevision: undefined,
  });
  const [createdDocumentId, setCreatedDocumentId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [serviceResponse, documentResponse] = await Promise.all([
          api.get(`/teams/${teamId}/services?limit=50`),
          knowledgeId ? api.get(`/knowledge/${knowledgeId}`) : Promise.resolve(null),
        ]);
        setServices(serviceResponse.data.services);
        if (documentResponse) {
          const document = documentResponse.data.document;
          setValues({
            title: document.title,
            description: document.description,
            kind: document.kind,
            bodyMarkdown: document.bodyMarkdown,
            tags: document.tags.join(', '),
            serviceId: document.serviceId?._id || document.serviceId || '',
            expectedRevision: document.currentRevision,
          });
        }
      } catch (requestError) {
        setError(messageFrom(requestError));
      }
    }
    load();
  }, [knowledgeId, teamId]);

  async function save(publish = false) {
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: values.title,
        description: values.description,
        kind: values.kind,
        bodyMarkdown: values.bodyMarkdown,
        tags: values.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        serviceId: values.serviceId || null,
        expectedRevision: values.expectedRevision,
      };
      let document;
      const currentDocumentId = knowledgeId || createdDocumentId;
      if (currentDocumentId) {
        const { data } = await api.patch(`/knowledge/${currentDocumentId}`, {
          ...payload,
          status: publish ? undefined : 'draft',
        });
        document = data.document;
      } else {
        const { data } = await api.post(`/teams/${teamId}/knowledge`, payload);
        document = data.document;
        setCreatedDocumentId(document._id);
        setValues((current) => ({ ...current, expectedRevision: document.currentRevision }));
      }

      if (publish) {
        await api.post(`/knowledge/${document._id}/publish`);
      }
      navigate(`/teams/${teamId}/knowledge/${document._id}`);
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setSaving(false);
    }
  }

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  if (team.role === 'VIEWER') return <p className="text-slate-400">You do not have permission to edit knowledge.</p>;

  return (
    <section className="space-y-6">
      <div>
        <p className="text-sm text-cyan-400">{team.name}</p>
        <h1 className="mt-1 text-3xl font-bold">{knowledgeId ? 'Edit document' : 'Runbook Editor'}</h1>
        <p className="mt-1 text-slate-400">Draft content is visible only to editors and owners.</p>
      </div>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      <form className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6" onSubmit={(event) => { event.preventDefault(); save(false); }}>
        <label className="block text-sm">
          Title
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
          Description
          <textarea
            className="mt-1 min-h-20 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            maxLength={2000}
            onChange={(event) => update('description', event.target.value)}
            value={values.description}
          />
        </label>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block text-sm">
            Document type
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('kind', event.target.value)}
              value={values.kind}
            >
              {KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            Associated service
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('serviceId', event.target.value)}
              value={values.serviceId}
            >
              <option value="">No associated service</option>
              {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            Tags <span className="text-slate-500">(comma-separated)</span>
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => update('tags', event.target.value)}
              value={values.tags}
            />
          </label>
        </div>
        <label className="block text-sm">
          Markdown content
          <textarea
            className="mt-1 min-h-96 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm"
            maxLength={100000}
            onChange={(event) => update('bodyMarkdown', event.target.value)}
            required
            value={values.bodyMarkdown}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            className="rounded-lg border border-slate-700 px-4 py-2"
            disabled={saving}
            type="submit"
          >
            Save draft
          </button>
          <button
            className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50"
            disabled={saving}
            onClick={(event) => { event.preventDefault(); save(true); }}
            type="button"
          >
            Publish
          </button>
        </div>
      </form>
    </section>
  );
}

export function KnowledgeDetailsPage() {
  const { knowledgeId, teamId } = useParams();
  const { team } = useOutletContext();
  const navigate = useNavigate();
  const [document, setDocument] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/knowledge/${knowledgeId}`);
      setDocument(data.document);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [knowledgeId]);

  useEffect(() => { load(); }, [load]);

  async function remove() {
    if (!window.confirm('Delete this knowledge document and its revision history?')) return;
    try {
      await api.delete(`/knowledge/${knowledgeId}`);
      navigate(`/teams/${teamId}/knowledge`);
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  if (!document && !error) return <p className="text-slate-400">Loading document…</p>;

  return (
    <section className="space-y-6">
      <Link className="text-sm text-cyan-400 hover:underline" to={`/teams/${teamId}/knowledge`}>← Runbook Library</Link>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      {document && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-cyan-400">{team.name} / {document.kind} / {document.status}</p>
              <h1 className="mt-1 text-3xl font-bold">{document.title}</h1>
              <p className="mt-2 text-slate-400">{document.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {document.tags.map((tag) => <span className="rounded bg-slate-800 px-2 py-1 text-xs" key={tag}>{tag}</span>)}
                {document.serviceId && <span className="text-xs text-cyan-300">{document.serviceId.name}</span>}
              </div>
            </div>
            {team.role !== 'VIEWER' && (
              <div className="flex gap-2">
                <button className="rounded-lg border border-slate-700 px-4 py-2" onClick={() => navigate(`/teams/${teamId}/knowledge/${knowledgeId}/edit`)} type="button">Edit</button>
                <button className="rounded-lg border border-rose-800 px-4 py-2 text-rose-300" onClick={remove} type="button">Delete</button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-500">
            <span>Revision {document.currentRevision}</span>
            <Link className="text-cyan-400 hover:underline" to={`/teams/${teamId}/knowledge/${knowledgeId}/revisions`}>Revision history</Link>
          </div>
          <article className="prose prose-invert max-w-none rounded-xl border border-slate-800 bg-slate-900 p-6">
            <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{document.bodyMarkdown}</ReactMarkdown>
          </article>
        </>
      )}
    </section>
  );
}

export function RevisionHistoryPage() {
  const { knowledgeId, teamId } = useParams();
  const { team } = useOutletContext();
  const [revisions, setRevisions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 5, total: 0, pages: 0 });
  const [error, setError] = useState('');

  const load = useCallback(async (page = 1) => {
    try {
      const { data } = await api.get(`/knowledge/${knowledgeId}/revisions?page=${page}&limit=5`);
      setRevisions(data.revisions);
      setPagination(data.pagination);
      setError('');
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }, [knowledgeId]);

  useEffect(() => { load(1); }, [load]);

  return (
    <section className="space-y-6">
      <div>
        <Link className="text-sm text-cyan-400 hover:underline" to={`/teams/${teamId}/knowledge/${knowledgeId}`}>← Document</Link>
        <h1 className="mt-3 text-3xl font-bold">Revision History</h1>
        <p className="mt-1 text-slate-400">{team.name} · immutable document snapshots</p>
      </div>
      {error && <p className="rounded-lg bg-rose-950 p-3 text-rose-200" role="alert">{error}</p>}
      <div className="space-y-3">
        {revisions.map((revision) => (
          <details className="rounded-xl border border-slate-800 bg-slate-900 p-5" key={revision._id}>
            <summary className="cursor-pointer">
              <span className="font-semibold">Version {revision.version}: {revision.title}</span>
              <span className="ml-3 text-sm text-slate-400">
                {revision.status} · {new Date(revision.createdAt).toLocaleString()}
              </span>
              <p className="mt-1 text-sm text-slate-500">
                {revision.changeNote || 'Updated'} · {revision.changedBy?.displayName || 'Team member'}
              </p>
            </summary>
            <div className="prose prose-invert mt-5 max-w-none border-t border-slate-800 pt-4">
              <p>{revision.description}</p>
              <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{revision.bodyMarkdown}</ReactMarkdown>
            </div>
          </details>
        ))}
      </div>
      <Pagination pagination={pagination} onPage={load} />
    </section>
  );
}
