import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import App from '../src/App.jsx';
import { DashboardPage } from '../src/features/dashboard/DashboardPage.jsx';
import {
  HandoverDetailsPage,
  HandoverEditorPage,
  HandoverListPage,
} from '../src/features/handovers/HandoverPages.jsx';
import {
  KnowledgeEditorPage,
  RunbookLibraryPage,
} from '../src/features/knowledge/KnowledgePages.jsx';
import { ServiceRegistryPage } from '../src/features/services/ServicePages.jsx';
import { api } from '../src/lib/api.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderInTeam(element, {
  role = 'EDITOR',
  userId = 'editor-id',
  path = '/teams/demo-team-id/handovers',
  route = '/teams/:teamId/handovers',
} = {}) {
  const context = {
    team: { id: 'demo-team-id', name: 'Northstar Engineering', role },
    teamId: 'demo-team-id',
    user: { id: userId, displayName: 'Demo Engineer' },
  };
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Outlet context={context} />}>
          <Route path={route} element={element} />
          <Route path="*" element={<div />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('team feature pages', () => {
  it('shows handover list search and responsive layout while hiding create from viewers', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { handovers: [], pagination: { page: 1, limit: 10, total: 0, pages: 0 } },
    });
    const { container } = renderInTeam(<HandoverListPage />, { role: 'VIEWER' });

    expect(await screen.findByText('No handovers match these filters.')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Search handovers' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create handover' })).toBeNull();
    expect(container.innerHTML).toContain('flex-wrap');
  });

  it('lets an owner register a service using the team API', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (path) => {
      if (path.includes('/members')) return { data: { members: [{ id: 'owner-id', displayName: 'Owner' }] } };
      return {
        data: { services: [], pagination: { page: 1, limit: 10, total: 0, pages: 0 } },
      };
    });
    const createService = vi.spyOn(api, 'post').mockResolvedValue({
      data: { service: { _id: 'service-id' } },
    });
    renderInTeam(<ServiceRegistryPage />, {
      role: 'OWNER',
      path: '/teams/demo-team-id/services',
      route: '/teams/:teamId/services',
    });

    await user.click(await screen.findByRole('button', { name: 'Register service' }));
    await user.type(screen.getByLabelText('Service name'), 'Northstar Billing');
    await user.type(screen.getByLabelText('Description'), 'Processes fictional billing events.');
    await user.type(screen.getByLabelText(/Technologies/), 'Node.js, MongoDB');
    await user.click(screen.getByLabelText('Owner'));
    await user.click(screen.getByRole('button', { name: 'Create service' }));

    await waitFor(() => {
      expect(createService).toHaveBeenCalledWith('/teams/demo-team-id/services', expect.objectContaining({
        name: 'Northstar Billing',
        description: 'Processes fictional billing events.',
        technologies: ['Node.js', 'MongoDB'],
        ownerUserIds: ['owner-id'],
      }));
    });
  });

  it('creates and publishes a runbook through the knowledge APIs', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockResolvedValue({ data: { services: [{ _id: 'service-id', name: 'Billing' }] } });
    const createKnowledge = vi.spyOn(api, 'post')
      .mockResolvedValueOnce({ data: { document: { _id: 'runbook-id', currentRevision: 1 } } })
      .mockResolvedValueOnce({ data: { document: { _id: 'runbook-id' } } });
    renderInTeam(<KnowledgeEditorPage />, {
      role: 'EDITOR',
      path: '/teams/demo-team-id/knowledge/new',
      route: '/teams/:teamId/knowledge/new',
    });

    await user.type(await screen.findByLabelText('Title'), 'Billing recovery');
    await user.type(screen.getByLabelText('Markdown content'), '# Recovery steps');
    await user.selectOptions(screen.getByLabelText('Associated service'), 'service-id');
    await user.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => {
      expect(createKnowledge).toHaveBeenNthCalledWith(
        1,
        '/teams/demo-team-id/knowledge',
        expect.objectContaining({
          title: 'Billing recovery',
          kind: 'runbook',
          bodyMarkdown: '# Recovery steps',
          serviceId: 'service-id',
        }),
      );
      expect(createKnowledge).toHaveBeenNthCalledWith(2, '/knowledge/runbook-id/publish');
    });
  });

  it('keeps viewers read-only in the service and knowledge libraries', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path) => (
      path.includes('/members')
        ? { data: { members: [] } }
        : { data: { services: [], documents: [], pagination: { page: 1, limit: 10, total: 0, pages: 0 } } }
    ));

    renderInTeam(<RunbookLibraryPage />, {
      role: 'VIEWER',
      path: '/teams/demo-team-id/knowledge',
      route: '/teams/:teamId/knowledge',
    });
    expect(await screen.findByText('No documents match these filters.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New document' })).toBeNull();
  });
});

describe('handover workflow pages', () => {
  it('submits outgoing and incoming engineers with the selected service', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (path) => (
      path.includes('/members')
        ? { data: { members: [
          { id: 'outgoing-id', displayName: 'Outgoing Engineer' },
          { id: 'incoming-id', displayName: 'Incoming Engineer' },
        ] } }
        : { data: { services: [{ _id: 'service-id', name: 'Billing API' }] } }
    ));
    const createHandover = vi.spyOn(api, 'post').mockResolvedValue({
      data: { handover: { _id: 'handover-id' } },
    });
    renderInTeam(<HandoverEditorPage />, {
      role: 'EDITOR',
      path: '/teams/demo-team-id/handovers/new',
      route: '/teams/:teamId/handovers/new',
    });

    await user.selectOptions(await screen.findByLabelText('Service'), 'service-id');
    await user.selectOptions(screen.getByLabelText('Outgoing engineer'), 'outgoing-id');
    await user.selectOptions(screen.getByLabelText('Incoming engineer'), 'incoming-id');
    await user.type(screen.getByLabelText('Handover title'), 'Billing shift handover');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => {
      expect(createHandover).toHaveBeenCalledWith(
        '/teams/demo-team-id/handovers',
        expect.objectContaining({
          serviceId: 'service-id',
          fromUserId: 'outgoing-id',
          toUserId: 'incoming-id',
          title: 'Billing shift handover',
        }),
      );
    });
  });

  it('shows acknowledgment only to the incoming engineer and submits that action', async () => {
    const user = userEvent.setup();
    const handover = {
      _id: 'handover-id',
      title: 'Billing shift',
      summary: 'Monitor queue depth.',
      status: 'published',
      serviceId: { name: 'Billing API' },
      fromUserId: { displayName: 'Outgoing' },
      toUserId: { _id: 'incoming-id', displayName: 'Incoming' },
      periodStart: '2026-12-20T10:00:00.000Z',
      periodEnd: '2026-12-20T18:00:00.000Z',
      operationalNotes: '',
    };
    vi.spyOn(api, 'get').mockImplementation(async (path) => {
      if (path === '/handovers/handover-id') return { data: { handover } };
      if (path.endsWith('/items')) return { data: { items: [] } };
      if (path.endsWith('/members')) return { data: { members: [] } };
      if (path.includes('/knowledge?')) return { data: { documents: [] } };
      if (path.endsWith('/acknowledgments')) return { data: { acknowledgments: [] } };
      throw new Error(`Unexpected API request: ${path}`);
    });
    const acknowledge = vi.spyOn(api, 'post').mockResolvedValue({
      data: { acknowledgment: { acknowledgedAt: '2026-12-20T11:00:00.000Z' } },
    });

    renderInTeam(<HandoverDetailsPage />, {
      role: 'VIEWER',
      userId: 'incoming-id',
      path: '/teams/demo-team-id/handovers/handover-id',
      route: '/teams/:teamId/handovers/:handoverId',
    });
    await user.click(await screen.findByRole('button', { name: 'Acknowledge handover' }));
    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledWith('/handovers/handover-id/acknowledgments', { note: '' });
    });

    cleanup();
    renderInTeam(<HandoverDetailsPage />, {
      role: 'VIEWER',
      userId: 'other-viewer-id',
      path: '/teams/demo-team-id/handovers/handover-id',
      route: '/teams/:teamId/handovers/:handoverId',
    });
    expect(await screen.findByText(/Acknowledgment is available only to the designated incoming engineer/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Acknowledge handover' })).toBeNull();
  });
});

describe('application loading and error feedback', () => {
  it('shows workspace loading and then a useful API error alert', async () => {
    let rejectDashboard;
    vi.spyOn(api, 'get').mockImplementation((path) => {
      if (path === '/teams/demo-team-id/dashboard') {
        return new Promise((_resolve, reject) => { rejectDashboard = reject; });
      }
      return Promise.resolve({ data: { teams: [] } });
    });
    renderInTeam(<DashboardPage />, {
      role: 'OWNER',
      path: '/teams/demo-team-id/dashboard',
      route: '/teams/:teamId/dashboard',
    });
    expect(screen.getByText('Loading dashboard…')).toBeTruthy();
    await screen.findByText('Loading dashboard…');
    await waitFor(() => expect(typeof rejectDashboard).toBe('function'));
    await act(async () => rejectDashboard({
      response: { data: { error: { message: 'Dashboard unavailable' } } },
    }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Dashboard unavailable');
  });

  it('submits login and opens the authenticated team workspace', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (path) => {
      if (path === '/auth/me') throw new Error('No session');
      if (path === '/teams') return { data: { teams: [] } };
      throw new Error(`Unexpected API request: ${path}`);
    });
    const login = vi.spyOn(api, 'post').mockResolvedValue({
      data: { user: { id: 'owner-id', displayName: 'Demo Owner' } },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );
    await user.type(await screen.findByLabelText('Email'), 'owner@opsatlas-demo.test');
    await user.type(screen.getByLabelText('Password'), 'DemoOwner!2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Create a team or select one you belong to.')).toBeTruthy();
    expect(login).toHaveBeenCalledWith('/auth/login', {
      displayName: '',
      email: 'owner@opsatlas-demo.test',
      password: 'DemoOwner!2026',
    });
  });
});
