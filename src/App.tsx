import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './data/store';
import { dashboardPathForRole } from './lib/routing';
import { ActionFeedback } from './components/ActionFeedback';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { SignIn } from './pages/SignIn';
import { SignUp } from './pages/SignUp';
import { ClientDashboard } from './pages/client/ClientDashboard';
import { BookAppointment } from './pages/client/BookAppointment';
import { MyAppointments } from './pages/client/MyAppointments';
import { ProviderDashboard } from './pages/provider/ProviderDashboard';
import { BarberScheduleLayout } from './pages/provider/BarberScheduleLayout';
import { ScheduleStatusPage } from './pages/provider/ScheduleStatusPage';
import { AppointmentDetail } from './pages/provider/AppointmentDetail';
import { DashboardLayout } from './components/DashboardLayout';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { CreateProvider } from './pages/admin/CreateProvider';
import { ManageSchedule } from './pages/provider/ManageSchedule';
import { MyClientRecords } from './pages/provider/MyClientRecords';
import { BarberFeedback } from './pages/provider/BarberFeedback';
import { ManageAppointments } from './pages/admin/ManageAppointments';
import { ManageUsers } from './pages/admin/ManageUsers';
import { ManageServices } from './pages/admin/ManageServices';
import { ManageBarberRecords } from './pages/admin/ManageBarberRecords';
import { ShopReports } from './pages/admin/ShopReports';
import { ManageFeedback } from './pages/admin/ManageFeedback';
import { Settings } from './pages/Settings';

function HomeRoute() {
  const { authReady, currentUser } = useApp();
  if (!authReady) {
    return <div role="status" className="grid min-h-screen place-items-center text-slate-600">Loading…</div>;
  }
  if (currentUser) {
    return <Navigate to={dashboardPathForRole(currentUser.role)} replace />;
  }
  return <><Navbar /><LandingPage /></>;
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50">
          <ActionFeedback>
          <Routes>
            <Route path="/" element={<HomeRoute />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />

            <Route
              path="/client"
              element={
                <ProtectedRoute allowedRoles={['client']}>
                  <DashboardLayout role="client" />
                </ProtectedRoute>
              }>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<ClientDashboard />} />
              <Route path="book" element={<BookAppointment />} />
              <Route path="appointments" element={<MyAppointments />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            <Route
              path="/provider"
              element={
                <ProtectedRoute allowedRoles={['provider']}>
                  <DashboardLayout role="provider" />
                </ProtectedRoute>
              }>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route element={<BarberScheduleLayout />}>
                <Route path="dashboard" element={<ProviderDashboard />} />
                <Route path="appointments" element={<Navigate to="pending" replace />} />
                <Route path="appointments/:status" element={<ScheduleStatusPage />} />
                <Route path="appointment/:id" element={<AppointmentDetail />} />
                <Route path="schedule" element={<ManageSchedule />} />
                <Route path="feedback" element={<BarberFeedback />} />
              </Route>
              <Route path="client-records" element={<MyClientRecords />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DashboardLayout role="admin" />
                </ProtectedRoute>
              }>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="create-provider" element={<CreateProvider />} />
              <Route path="appointments" element={<ManageAppointments />} />
              <Route path="users" element={<ManageUsers />} />
              <Route path="clients" element={<Navigate to="/admin/users?tab=clients" replace />} />
              <Route path="staff" element={<Navigate to="/admin/users?tab=staff" replace />} />
              <Route path="services" element={<ManageServices />} />
              <Route path="barber-records" element={<ManageBarberRecords />} />
              <Route path="reports" element={<ShopReports />} />
              <Route path="feedback" element={<ManageFeedback />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </ActionFeedback>
        </div>
      </BrowserRouter>
    </AppProvider>);

}
