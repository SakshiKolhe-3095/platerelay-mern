import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/layout/Layout';
import ProtectedRoute from './routes/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import DashboardRedirect from './pages/DashboardRedirect';
import DonorDashboard from './pages/DonorDashboard';
import ReceiverDashboard from './pages/ReceiverDashboard';
import CreateListing from './pages/CreateListing';
import EditListing from './pages/EditListing';
import ListingDetail from './pages/ListingDetail';
import NotFound from './pages/NotFound';

const donorOnly = (el) => <ProtectedRoute roles={['donor']}>{el}</ProtectedRoute>;

export default function App() {
  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="dashboard" element={<ProtectedRoute><DashboardRedirect /></ProtectedRoute>} />
          <Route path="donor" element={donorOnly(<DonorDashboard />)} />
          <Route path="donor/new" element={donorOnly(<CreateListing />)} />
          <Route path="receiver" element={<ProtectedRoute roles={['receiver']}><ReceiverDashboard /></ProtectedRoute>} />
          <Route path="listings/:id" element={<ProtectedRoute><ListingDetail /></ProtectedRoute>} />
          <Route path="listings/:id/edit" element={donorOnly(<EditListing />)} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}