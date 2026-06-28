import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import MainLayout from './layout/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import ProjectsPage from './pages/ProjectsPage';
import TasksPage from './pages/TasksPage';
import EditTaskPage from './pages/EditTaskPage';
import authService from './services/auth.service';

const PrivateRoute = ({ children, roles }) => {
  const user = authService.getCurrentUser();
  if (!user) return <Navigate to="/login" />;
  
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" />;
  }

  return <MainLayout>{children}</MainLayout>;
};

function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#6366f1', // Premium Indigo
          borderRadius: 8,
          colorBgLayout: '#f8fafc',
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
  );
}

export default App;
