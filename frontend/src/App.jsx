import { Routes, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Books from './pages/Books';
import BookDetails from './pages/BookDetails';
import About from './pages/About';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';

import Dashboard from './pages/student/Dashboard';
import QRScanner from './pages/student/QRScanner';
import MyBooks from './pages/student/MyBooks';
import Reservations from './pages/student/Reservations';
import Seats from './pages/student/Seats';
import Renewals from './pages/student/Renewals';
import Wishlist from './pages/student/Wishlist';
import ReadingHistory from './pages/student/ReadingHistory';
import EBookReader from './pages/student/EBookReader';
import Recommendations from './pages/student/Recommendations';
import Notifications from './pages/student/Notifications';
import Profile from './pages/student/Profile';

import ExamHub from './pages/exams/ExamHub';
import ExamCategoryPage from './pages/exams/ExamCategoryPage';
import MockTestRunner from './pages/exams/MockTestRunner';

import ProcessTracking from './pages/tracking/ProcessTracking';

import LibrarianDashboard from './pages/librarian/LibrarianDashboard';

import AdminDashboard from './pages/admin/AdminDashboard';
import BookManagement from './pages/admin/BookManagement';
import BookForm from './pages/admin/BookForm';
import QRManagement from './pages/admin/QRManagement';
import UserList from './pages/admin/UserList';
import BorrowingActivity from './pages/admin/BorrowingActivity';
import RenewalActivity from './pages/admin/RenewalActivity';
import ReviewModeration from './pages/admin/ReviewModeration';
import Reports from './pages/admin/Reports';
import InstitutionSettings from './pages/admin/InstitutionSettings';
import TicketsAdmin from './pages/admin/TicketsAdmin';
import ExamManager from './pages/admin/ExamManager';

export default function App() {
  return (
    <>
      <Routes>
        {/* Public & Shared */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/books" element={<Books />} />
          <Route path="/books/:id" element={<BookDetails />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/seats" element={<Seats />} />
          <Route path="/exams" element={<ExamHub />} />
          <Route path="/exams/:slug" element={<ExamCategoryPage />} />
          <Route path="/exams/attempt/:attemptId" element={
            <ProtectedRoute><MockTestRunner /></ProtectedRoute>
          } />
          <Route path="/read/:id" element={
            <ProtectedRoute><EBookReader /></ProtectedRoute>
          } />
        </Route>

        {/* Student & Faculty Dashboard */}
        <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/tracking" element={<ProcessTracking mode="student" />} />
          <Route path="/qr-scanner" element={<QRScanner />} />
          <Route path="/my-books" element={<MyBooks />} />
          <Route path="/reservations" element={<Reservations />} />
          <Route path="/renewals" element={<Renewals />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/reading-history" element={<ReadingHistory />} />
          <Route path="/recommendations" element={<Recommendations />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* Librarian Dashboard */}
        <Route element={<ProtectedRoute staffOnly><DashboardLayout /></ProtectedRoute>}>
          <Route path="/librarian" element={<LibrarianDashboard />} />
          <Route path="/librarian/tracking" element={<ProcessTracking mode="librarian" />} />
          <Route path="/librarian/reservations" element={<Reservations staffMode />} />
        </Route>

        {/* Staff Shared & Institution Admin Dashboard */}
        <Route element={<ProtectedRoute staffOnly><DashboardLayout /></ProtectedRoute>}>
          <Route path="/admin/books" element={<BookManagement />} />
          <Route path="/admin/books/add" element={<BookForm />} />
          <Route path="/admin/books/edit/:id" element={<BookForm />} />
          <Route path="/admin/qr" element={<QRManagement />} />
          <Route path="/admin/users" element={<UserList />} />
          <Route path="/admin/borrowings" element={<BorrowingActivity />} />
          <Route path="/admin/renewals" element={<RenewalActivity />} />
          <Route path="/admin/reviews" element={<ReviewModeration />} />
          <Route path="/admin/tickets" element={<TicketsAdmin />} />
          <Route path="/admin/exams" element={<ExamManager />} />
          <Route path="/admin/reports" element={<Reports />} />
        </Route>

        {/* Super Admin / Institution Admin Only */}
        <Route element={<ProtectedRoute adminOnly><DashboardLayout /></ProtectedRoute>}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/institution" element={<InstitutionSettings />} />
          <Route path="/admin/tracking" element={<ProcessTracking mode="admin" />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
    </>
  );
}
