import { Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/app_shell';
import { type IconName } from './components/ui/icon';
import { HubLayout } from './components/layout/hub_layout';
import { ConfirmProvider } from './components/ui/modal';
import { SkeletonRows } from './components/ui/states';
import { AuditPage, DiseasesPage, UsersPage } from './pages/admin_pages';
import { AuthPage } from './pages/auth_page';
import { CasesPage, ReportsPage, TestsPage } from './pages/case_pages';
import { DashboardPage } from './pages/dashboard_page';
import { AlertsPage, QuarantinePage, TasksPage } from './pages/followup_pages';
import { MapDataPage } from './pages/map_data_page';
import { PersonPage } from './pages/person_page';
import { PlacePage } from './pages/place_page';
import { ContactsPage, HouseholdsPage, PeoplePage, PlacesPage, VisitsPage } from './pages/registry_pages';
import { ProfilePage } from './pages/profile_page';
import { MapPage } from './pages/map_page';
import { NetworkPage, SimulationPage, SourcePage, TracePage } from './pages/tracing_pages';
import { AuthProvider, use_auth } from './state/auth';
import { MetaProvider } from './state/meta';
import { ThemeProvider } from './state/theme';
import { ToastProvider } from './state/toast';

function Loading() {
  return (
    <div className="page">
      <SkeletonRows count={4} height="4rem" />
    </div>
  );
}

function RequireAuth({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = use_auth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

interface TabItem {
  to: string;
  label: string;
  icon: IconName;
}

const REGISTRY: TabItem[] = [
  { to: '/registry/people', label: 'People', icon: 'user' },
  { to: '/registry/households', label: 'Households', icon: 'home' },
  { to: '/registry/places', label: 'Places', icon: 'pin' },
  { to: '/registry/visits', label: 'Visits', icon: 'clock' },
  { to: '/registry/contacts', label: 'Contacts', icon: 'users' },
];
const CASES: TabItem[] = [
  { to: '/cases/list', label: 'Cases', icon: 'clipboard' },
  { to: '/cases/tests', label: 'Lab Tests', icon: 'flask' },
  { to: '/cases/reports', label: 'Reports', icon: 'download' },
];
const TRACING: TabItem[] = [
  { to: '/tracing/trace', label: 'Trace', icon: 'route' },
  { to: '/tracing/network', label: 'Network', icon: 'graph' },
  { to: '/tracing/map', label: 'Map', icon: 'map' },
  { to: '/tracing/source', label: 'Source', icon: 'target' },
  { to: '/tracing/simulation', label: 'Simulation', icon: 'play' },
];
const FOLLOWUP: TabItem[] = [
  { to: '/followup/quarantine', label: 'Quarantine', icon: 'lock' },
  { to: '/followup/tasks', label: 'Tasks', icon: 'check' },
  { to: '/followup/alerts', label: 'Alerts', icon: 'bell' },
];
const ADMIN: TabItem[] = [
  { to: '/admin/users', label: 'Users', icon: 'users' },
  { to: '/admin/diseases', label: 'Diseases', icon: 'thermo' },
  { to: '/admin/map', label: 'Map Data', icon: 'upload' },
  { to: '/admin/audit', label: 'Audit Log', icon: 'history' },
];

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <MetaProvider>
              <BrowserRouter>
                <Suspense fallback={<Loading />}>
                  <Routes>
                    <Route path="/login" element={<AuthPage mode="login" />} />
                    <Route path="/signup" element={<AuthPage mode="signup" />} />
                    <Route
                      element={
                        <RequireAuth>
                          <AppShell />
                        </RequireAuth>
                      }
                    >
                      <Route index element={<DashboardPage />} />
                      <Route path="registry" element={<HubLayout title="Registry" tabs={REGISTRY} />}>
                        <Route index element={<Navigate to="people" replace />} />
                        <Route path="people" element={<PeoplePage />} />
                        <Route path="households" element={<HouseholdsPage />} />
                        <Route path="places" element={<PlacesPage />} />
                        <Route path="visits" element={<VisitsPage />} />
                        <Route path="contacts" element={<ContactsPage />} />
                      </Route>
                      <Route path="profile" element={<ProfilePage />} />
                      <Route path="registry/people/:id" element={<PersonPage />} />
                      <Route path="registry/places/:id" element={<PlacePage />} />
                      <Route path="cases" element={<HubLayout title="Cases" tabs={CASES} />}>
                        <Route index element={<Navigate to="list" replace />} />
                        <Route path="list" element={<CasesPage />} />
                        <Route path="tests" element={<TestsPage />} />
                        <Route path="reports" element={<ReportsPage />} />
                      </Route>
                      <Route path="tracing" element={<HubLayout title="Contact Tracing" tabs={TRACING} />}>
                        <Route index element={<Navigate to="trace" replace />} />
                        <Route path="trace" element={<TracePage />} />
                        <Route path="network" element={<NetworkPage />} />
                        <Route path="map" element={<MapPage />} />
                        <Route path="hotspots" element={<Navigate to="../map" replace />} />
                        <Route path="source" element={<SourcePage />} />
                        <Route path="simulation" element={<SimulationPage />} />
                      </Route>
                      <Route path="followup" element={<HubLayout title="Follow Up" tabs={FOLLOWUP} />}>
                        <Route index element={<Navigate to="quarantine" replace />} />
                        <Route path="quarantine" element={<QuarantinePage />} />
                        <Route path="tasks" element={<TasksPage />} />
                        <Route path="alerts" element={<AlertsPage />} />
                      </Route>
                      <Route
                        path="admin"
                        element={
                          <RequireAuth admin>
                            <HubLayout title="Admin" tabs={ADMIN} />
                          </RequireAuth>
                        }
                      >
                        <Route index element={<Navigate to="users" replace />} />
                        <Route path="users" element={<UsersPage />} />
                        <Route path="diseases" element={<DiseasesPage />} />
                        <Route path="map" element={<MapDataPage />} />
                        <Route path="audit" element={<AuditPage />} />
                      </Route>
                    </Route>
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </MetaProvider>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
