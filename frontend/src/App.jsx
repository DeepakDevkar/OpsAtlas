import { createContext, useContext, useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { api } from './lib/api.js';
import { DashboardPage } from './features/dashboard/DashboardPage.jsx';
import {
  KnowledgeDetailsPage,
  KnowledgeEditorPage,
  RevisionHistoryPage,
  RunbookLibraryPage,
} from './features/knowledge/KnowledgePages.jsx';
import { ServiceDetailsPage, ServiceRegistryPage } from './features/services/ServicePages.jsx';
import {
  HandoverDetailsPage,
  HandoverEditorPage,
  HandoverListPage,
} from './features/handovers/HandoverPages.jsx';

const AuthContext = createContext(null);

function useAuth() {
  return useContext(AuthContext);
}

function errorMessage(error) {
  return error.response?.data?.error?.message || 'Something went wrong. Please try again.';
}

function AuthPage({ register = false }) {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ displayName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/auth/${register ? 'register' : 'login'}`, values);
      if (register) {
        navigate('/login', { state: { message: data.message } });
      } else {
        setUser(data.user);
        navigate('/workspace');
      }
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-cyan-400">OpsAtlas</p>
        <h1 className="mt-3 text-2xl font-bold">{register ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-sm text-slate-400">
          {register ? 'Register to start your team workspace.' : 'Sign in to your team workspace.'}
        </p>
        {!register && location.state?.message && (
          <p className="mt-4 text-sm text-emerald-300" role="status">{location.state.message}</p>
        )}
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          {register && (
            <label className="block text-sm">
              Name
              <input
                autoComplete="name"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
                maxLength={100}
                onChange={(event) => setValues({ ...values, displayName: event.target.value })}
                required
                value={values.displayName}
              />
            </label>
          )}
          <label className="block text-sm">
            Email
            <input
              autoComplete="email"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              onChange={(event) => setValues({ ...values, email: event.target.value })}
              required
              type="email"
              value={values.email}
            />
          </label>
          <label className="block text-sm">
            Password
            <input
              autoComplete={register ? 'new-password' : 'current-password'}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              minLength={8}
              onChange={(event) => setValues({ ...values, password: event.target.value })}
              required
              type="password"
              value={values.password}
            />
          </label>
          {error && <p className="text-sm text-rose-400" role="alert">{error}</p>}
          <button
            className="w-full rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60"
            disabled={submitting}
            type="submit"
          >
            {submitting ? 'Please wait…' : register ? 'Register' : 'Sign in'}
          </button>
        </form>
        <p className="mt-5 text-sm text-slate-400">
          {register ? 'Already registered?' : 'New to OpsAtlas?'}{' '}
          <Link className="text-cyan-400 hover:underline" to={register ? '/login' : '/register'}>
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  );
}

function ProtectedRoute({ children }) {
  const { loading, user } = useAuth();
  if (loading) return <p className="p-8 text-slate-300">Loading workspace…</p>;
  return user ? children : <Navigate replace to="/login" />;
}

function TeamWorkspace() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [members, setMembers] = useState([]);
  const [teamName, setTeamName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('EDITOR');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const team = teams.find((item) => item.id === selectedTeam);

  async function loadTeams() {
    const { data } = await api.get('/teams');
    setTeams(data.teams);
    setSelectedTeam((current) => current || data.teams[0]?.id || '');
  }

  async function loadMembers(teamId) {
    if (!teamId) {
      setMembers([]);
      return;
    }
    const { data } = await api.get(`/teams/${teamId}/members`);
    setMembers(data.members);
  }

  useEffect(() => {
    loadTeams().catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  useEffect(() => {
    loadMembers(selectedTeam).catch((requestError) => setError(errorMessage(requestError)));
  }, [selectedTeam]);

  async function createTeam(event) {
    event.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/teams', { name: teamName });
      setTeams((current) => [...current, data.team]);
      setSelectedTeam(data.team.id);
      setTeamName('');
      setNotice('Team created. You are its OWNER.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function addMember(event) {
    event.preventDefault();
    setError('');
    try {
      const { data } = await api.post(`/teams/${selectedTeam}/members`, {
        email: memberEmail,
        role: memberRole,
      });
      setMemberEmail('');
      setNotice(data.message);
      await loadMembers(selectedTeam);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function changeRole(membershipId, role) {
    setError('');
    try {
      await api.patch(`/teams/${selectedTeam}/members/${membershipId}`, { role });
      await loadMembers(selectedTeam);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function removeMember(membershipId) {
    setError('');
    try {
      await api.delete(`/teams/${selectedTeam}/members/${membershipId}`);
      await loadMembers(selectedTeam);
      setNotice('Team member removed.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-cyan-400">OpsAtlas</p>
            <h1 className="text-xl font-bold">Team workspace</h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-300">{user?.displayName}</span>
            <button className="text-cyan-400 hover:underline" onClick={logout} type="button">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-8 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-5">
          <label className="block text-sm text-slate-300">
            Your teams
            <select
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2"
              onChange={(event) => setSelectedTeam(event.target.value)}
              value={selectedTeam}
            >
              <option value="">Select a team</option>
              {teams.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.role}</option>
              ))}
            </select>
          </label>
          <form className="rounded-xl border border-slate-800 bg-slate-900 p-4" onSubmit={createTeam}>
            <h2 className="font-semibold">Create a team</h2>
            <input
              className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              maxLength={100}
              minLength={2}
              onChange={(event) => setTeamName(event.target.value)}
              placeholder="Team name"
              required
              value={teamName}
            />
            <button className="mt-3 w-full rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950">
              Create team
            </button>
          </form>
        </aside>
        <section className="space-y-5">
          {error && <p className="rounded-lg bg-rose-950 p-3 text-sm text-rose-200" role="alert">{error}</p>}
          {notice && <p className="rounded-lg bg-emerald-950 p-3 text-sm text-emerald-200">{notice}</p>}
          {team ? (
            <>
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                <p className="text-sm text-cyan-400">{team.role}</p>
                <h2 className="mt-1 text-2xl font-bold">{team.name}</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Team access is managed through OWNER, EDITOR, and VIEWER roles.
                </p>
                <button
                  className="mt-5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950"
                  onClick={() => navigate(`/teams/${team.id}/dashboard`)}
                  type="button"
                >
                  Open team workspace
                </button>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h2 className="text-lg font-semibold">Members</h2>
                <ul className="mt-4 divide-y divide-slate-800">
                  {members.map((member) => (
                    <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={member.membershipId}>
                      <div>
                        <p>{member.displayName}</p>
                        <p className="text-sm text-slate-400">{member.email}</p>
                      </div>
                      {team.role === 'OWNER' && member.role !== 'OWNER' ? (
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Role for ${member.email}`}
                            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm"
                            onChange={(event) => changeRole(member.membershipId, event.target.value)}
                            value={member.role}
                          >
                            <option value="EDITOR">EDITOR</option>
                            <option value="VIEWER">VIEWER</option>
                          </select>
                          <button
                            className="text-sm text-rose-400 hover:underline"
                            onClick={() => removeMember(member.membershipId)}
                            type="button"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400">{member.role}</span>
                      )}
                    </li>
                  ))}
                </ul>
                {team.role === 'OWNER' && (
                  <form className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-5" onSubmit={addMember}>
                    <input
                      className="min-w-52 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                      onChange={(event) => setMemberEmail(event.target.value)}
                      placeholder="Existing user's email"
                      required
                      type="email"
                      value={memberEmail}
                    />
                    <select
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                      onChange={(event) => setMemberRole(event.target.value)}
                      value={memberRole}
                    >
                      <option value="EDITOR">EDITOR</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                    <button className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">
                      Add member
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-slate-300">
              Create a team or select one you belong to.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function TeamShell() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/teams')
      .then(({ data }) => {
        const memberTeam = data.teams.find((item) => item.id === teamId);
        if (memberTeam) setTeam(memberTeam);
        else navigate('/workspace', { replace: true });
      })
      .catch((requestError) => setError(errorMessage(requestError)));
  }, [teamId, navigate]);

  async function signOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  if (error) return <p className="p-8 text-rose-300" role="alert">{error}</p>;
  if (!team) return <p className="p-8 text-slate-300">Loading team workspace…</p>;

  const links = [
    ['Dashboard', 'dashboard'],
    ['Service Registry', 'services'],
    ['Runbook Library', 'knowledge'],
    ['Handovers', 'handovers'],
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <Link className="text-sm font-semibold uppercase tracking-widest text-cyan-400" to="/workspace">
              OpsAtlas
            </Link>
            <p className="mt-1 text-lg font-bold">{team.name}</p>
          </div>
          <nav aria-label="Team navigation" className="flex flex-wrap gap-2">
            {links.map(([label, path]) => (
              <Link
                className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
                key={path}
                to={`/teams/${teamId}/${path}`}
              >
                {label}
              </Link>
            ))}
            <Link className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800" to="/workspace">
              Teams
            </Link>
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">{user?.displayName} · {team.role}</span>
            <button className="text-cyan-400 hover:underline" onClick={signOut} type="button">Sign out</button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-8">
        <Outlet context={{ team, teamId, user }} />
      </div>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    await api.post('/auth/logout');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout }}>
      <Routes>
        <Route path="/login" element={user ? <Navigate replace to="/workspace" /> : <AuthPage />} />
        <Route path="/register" element={user ? <Navigate replace to="/workspace" /> : <AuthPage register />} />
        <Route
          path="/workspace"
          element={
            <ProtectedRoute>
              <TeamWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teams/:teamId"
          element={
            <ProtectedRoute>
              <TeamShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate replace to="dashboard" />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="services" element={<ServiceRegistryPage />} />
          <Route path="services/:serviceId" element={<ServiceDetailsPage />} />
          <Route path="knowledge" element={<RunbookLibraryPage />} />
          <Route path="knowledge/new" element={<KnowledgeEditorPage />} />
          <Route path="knowledge/:knowledgeId" element={<KnowledgeDetailsPage />} />
          <Route path="knowledge/:knowledgeId/edit" element={<KnowledgeEditorPage />} />
          <Route path="knowledge/:knowledgeId/revisions" element={<RevisionHistoryPage />} />
          <Route path="handovers" element={<HandoverListPage />} />
          <Route path="handovers/new" element={<HandoverEditorPage />} />
          <Route path="handovers/:handoverId" element={<HandoverDetailsPage />} />
          <Route path="handovers/:handoverId/edit" element={<HandoverEditorPage />} />
        </Route>
        <Route path="*" element={<Navigate replace to={user ? '/workspace' : '/login'} />} />
      </Routes>
    </AuthContext.Provider>
  );
}
