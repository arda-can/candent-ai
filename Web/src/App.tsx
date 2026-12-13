import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';

// --- DIŞ SAYFALAR (Auth Gerekmez) ---
import Landing from './pages/Landing';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Checkout from './pages/Checkout';

// --- PANEL YAPISI (layouts klasöründen) ---
// DashboardLayout navigasyon ve bildirimleri yönetir
import DashboardLayout from './layouts/DashboardLayout'; 

// --- DOKTOR PANELİ SAYFALARI (pages klasöründen) ---
import DashboardPage from './pages/DashboardPage'; // İstatistikler ve grafikler
import NewAnalysisPage from './pages/NewAnalysisPage'; // Röntgen yükleme alanı
import AnalysisResultPage from './pages/AnalysisResultPage'; // Analiz sonuç raporu
import PatientsPage from './pages/PatientsPage'; // Kayıtlı hasta listesi
import PatientDetailPage from './pages/PatientDetailPage'; // Hasta detay ve analiz geçmişi
import SettingsPage from './pages/SettingsPage'; // Profil ve uygulama ayarları
import UpgradePage from './pages/UpgradePage'; // Plan yükseltme sayfası

// --- ADMİN SAYFALARI ---
import AdminDashboard from './pages/AdminDashboard';

function App() {
  return (
    <ErrorBoundary>
    <AuthProvider>
      <NotificationProvider>
        <Router>
          <Routes>
          {/* 1. Herkese Açık Sayfalar */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/checkout" element={<Checkout />} />

          {/* 2. Doktor Paneli (Giriş Şartı) */}
          {/* ProtectedRoute, yetkisiz erişimi engeller ve AuthContext'i kullanır */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/* Direkt /dashboard yolu İstatistikleri (DashboardPage) açar */}
            <Route index element={<DashboardPage />} />
            
            {/* Alt Sayfalar: Navigasyon linkleri DashboardLayout'ta tanımlanmıştır */}
            <Route path="new-analysis" element={<NewAnalysisPage />} />
            
            {/* Sonuç sayfası hem /dashboard/result hem de opsiyonel olarak ID ile çalışabilir */}
            <Route path="result" element={<AnalysisResultPage />} />
            
            <Route path="patients" element={<PatientsPage />} />
            <Route path="patients/:patient_id" element={<PatientDetailPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="upgrade" element={<UpgradePage />} />
          </Route>

          {/* 3. Admin Paneli (Sadece Admin Yetkisiyle) */}
          <Route 
            path="/admin" 
            element={
              <ProtectedRoute requireAdmin>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
          </Route>

          {/* 4. Yanlış Yollar: Bilinmeyen adresleri ana sayfaya yönlendirir */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </NotificationProvider>
    </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;