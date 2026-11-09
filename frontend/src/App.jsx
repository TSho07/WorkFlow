import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, theme as antdTheme } from 'antd';
import MainLayout from './layout/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import ProjectsPage from './pages/ProjectsPage';
import TasksPage from './pages/TasksPage';
import EditTaskPage from './pages/EditTaskPage';
import authService from './services/auth.service';

export const ThemeContext = createContext({
  isDarkMode: false,
  toggleTheme: () => {},
});

export const useThemeMode = () => useContext(ThemeContext);

const PrivateRoute = ({ children, roles }) => {
  const user = authService.getCurrentUser();
  if (!user) return <Navigate to="/login" />;
  
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" />;
  }

  return <MainLayout>{children}</MainLayout>;
};

function App() {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('workflow_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.setAttribute('data-theme', 'dark');
      localStorage.setItem('workflow_theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
      localStorage.setItem('workflow_theme', 'light');
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode((prev) => !prev);

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme }}>
      <ConfigProvider
        theme={{
          algorithm: isDarkMode ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
          token: {
            colorPrimary: isDarkMode ? '#3b82f6' : '#18181b',
            colorInfo: '#2563eb',
            colorSuccess: '#059669',
            colorWarning: '#d97706',
            colorError: '#dc2626',
            borderRadius: 6,
            controlHeight: 32,
            fontSize: 13,
            colorBgLayout: isDarkMode ? '#09090b' : '#f8f9fa',
            colorBgContainer: isDarkMode ? '#121215' : '#ffffff',
            colorBorder: isDarkMode ? '#27272a' : '#e4e4e7',
            colorBorderSecondary: isDarkMode ? '#18181b' : '#f4f4f5',
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
          },
        }}
      >
        <Router>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route 
              path="/" 
              element={
                <PrivateRoute>
                  <DashboardPage />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/projects" 
              element={
                <PrivateRoute roles={['ROLE_HEAD', 'ROLE_MANAGER', 'ROLE_EMPLOYEE']}>
                  <ProjectsPage />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/tasks" 
              element={
                <PrivateRoute roles={['ROLE_HEAD', 'ROLE_MANAGER', 'ROLE_EMPLOYEE']}>
                  <TasksPage />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/tasks/edit/:id" 
              element={
                <PrivateRoute roles={['ROLE_HEAD', 'ROLE_MANAGER', 'ROLE_EMPLOYEE']}>
                  <EditTaskPage />
                </PrivateRoute>
              } 
            />
            <Route path="/users" element={<PrivateRoute><UsersPage /></PrivateRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}

export default App;
