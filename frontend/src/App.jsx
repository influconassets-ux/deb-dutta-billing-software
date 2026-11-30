import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Header from './components/Header';
import CreateBill from './pages/CreateBill';
import BillsLedger from './pages/BillsLedger';
import RoughBills from './pages/RoughBills';
import SettingsPage from './pages/SettingsPage';
import Login from './pages/Login';
import LedgerGate from './components/LedgerGate';
import SettingsGate from './components/SettingsGate';
import { AlertProvider } from './context/AlertContext';

import './App.css';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const AppLayout = ({ children }) => {
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  return (
    <div className="app-container">
      <div className="ambient-mesh"></div>
      {!isAuthPage && <Header />}
      <div className={isAuthPage ? "" : "main-content-wrapper"}>
        {children}
      </div>
    </div>
  );
};

function App() {
  return (
    <AlertProvider>
      <Router>
        <AppLayout>
        <Routes>
          <Route path="/login" element={<Login />} />

          
          {/* Protected Routes */}
          <Route path="/" element={<ProtectedRoute><CreateBill /></ProtectedRoute>} />
          <Route path="/ledger" element={<ProtectedRoute><LedgerGate><BillsLedger /></LedgerGate></ProtectedRoute>} />
          <Route path="/rough-bills" element={<ProtectedRoute><RoughBills /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsGate><SettingsPage /></SettingsGate></ProtectedRoute>} />
        </Routes>
      </AppLayout>
    </Router>
    </AlertProvider>
  );
}

export default App;
