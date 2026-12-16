import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/dashboard/Dashboard";
import Dashboard1 from "./pages/dashboard/Dashboard1";
import Login from "./pages/auth/Login";
import CompaniesPage from "./pages/companies/CompaniesPage";

import HistoryPage from "./pages/history/HistoryPage";
import HistoryDetailsPage from "./pages/history/HistoryDetailsPage";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import PublicRoute from "./components/auth/PublicRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import "./index.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Dashboard />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/dashboard-1"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <Dashboard1 />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/companies"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <CompaniesPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <HistoryPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/history/:jobId"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <HistoryDetailsPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
