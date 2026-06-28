import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DesktopOutlined,
  FileOutlined,
  PieChartOutlined,
  TeamOutlined,
  UserOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Layout, Menu, theme, Button, Space, Typography, Dropdown } from 'antd';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import authService from '../services/auth.service';
import NotificationBell from '../components/NotificationBell';
import TwoFactorModal from '../components/TwoFactorModal';

const { Header, Content, Footer, Sider } = Layout;
const { Text } = Typography;

function getItem(label, key, icon, children) {
  return {
    key,
    icon,
    children,
    label,
  };
}

const items = [
  getItem('Bảng điều khiển', '/', <PieChartOutlined />),
  getItem('Dự án', '/projects', <DesktopOutlined />),
  getItem('Công việc', '/tasks', <FileOutlined />),
  getItem('Người dùng', '/users', <TeamOutlined />),
];

const MainLayout = ({ children }) => {
  const { t, i18n } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const user = authService.getCurrentUser();
  const isAdmin = user?.role === 'ROLE_ADMIN';

  const menuItems = items.filter(item => {
    if (isAdmin && (item.key === '/' || item.key === '/projects' || item.key === '/tasks')) {
      return false;
    }
    if (!isAdmin && item.key === '/users') {
      return false;
    }
    return true;
  }).map(item => {
    let key = '';
    if (item.key === '/') key = 'dashboard';
    if (item.key === '/projects') key = 'projects';
    if (item.key === '/tasks') key = 'tasks';
    if (item.key === '/users') key = 'users';
    return {
      ...item,
      label: <Link to={item.key}>{t(`menu.${key}`)}</Link>
    };
  });

  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  const handleLogout = () => {
    authService.logout();
    navigate('/login');
  };

  if (!user) {
    navigate('/login');
    return null;
  }

  const userMenu = [
    {
      key: '2fa',
      label: t('twoFactor.settings', 'Cài đặt 2FA'),
      icon: <SafetyCertificateOutlined />,
      onClick: () => setTwoFactorOpen(true),
    },
    {
      key: 'logout',
      label: t('common.logout', 'Đăng xuất'),
      icon: <LogoutOutlined />,
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Sider 
        collapsible 
        collapsed={collapsed} 
        onCollapse={(value) => setCollapsed(value)}
        style={{
          overflow: 'auto',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 1000,
          background: '#0f172a',
        }}
      >
        <div style={{ 
          height: 48, 
          margin: 16, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: collapsed ? 0 : '12px',
          padding: collapsed ? 0 : '0 8px',
          transition: 'all 0.3s' 
        }}>
          <img src="/Logo.png" alt="Logo" style={{ height: '32px', width: '32px', objectFit: 'contain' }} />
          {!collapsed && (
            <Text style={{ color: '#818cf8', fontWeight: 'bold', fontSize: '18px', letterSpacing: '0.5px' }}>
              WorkFlow
            </Text>
          )}
        </div>
        <Menu 
          theme="dark" 
          defaultSelectedKeys={[location.pathname]} 
          mode="inline" 
          items={menuItems} 
          style={{ background: 'transparent' }}
        />
      </Sider>
      <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'all 0.2s', background: 'transparent' }}>
        <Header style={{ 
          padding: '0 24px', 
          background: '#ffffff', 
          borderBottom: '1px solid #e2e8f0',
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center' 
        }}>
          <Typography.Title level={4} style={{ margin: 0, color: '#6366f1' }}>{t('common.appName')}</Typography.Title>
          <Space size="large">
            <Button 
              type="text" 
              onClick={() => i18n.changeLanguage(i18n.language === 'en' ? 'vi' : 'en')}
              style={{ display: 'flex', alignItems: 'center', gap: 4 }}
            >
              {i18n.language === 'en' ? '🇬🇧 EN' : '🇻🇳 VI'}
            </Button>
            <NotificationBell />
            <Dropdown menu={{ items: userMenu }} trigger={['click']} placement="bottomRight">
              <Space style={{ cursor: 'pointer', padding: '4px 12px', borderRadius: 20, background: '#f1f5f9' }}>
                <UserOutlined style={{ color: '#64748b' }} />
                <Text strong style={{ color: '#334155' }}>{user.fullName}</Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: '24px 24px 0' }}>
          <div 
            className="premium-card" 
            style={{ 
              padding: 24, 
              minHeight: 360, 
              background: '#ffffff'
            }}
          >
            {children}
          </div>
        </Content>
        <Footer style={{ textAlign: 'center', color: '#94a3b8', padding: '20px 50px' }}>
          WorkFlow ©{new Date().getFullYear()} developed by Sho
        </Footer>
      </Layout>
      <TwoFactorModal open={twoFactorOpen} onCancel={() => setTwoFactorOpen(false)} />
    </Layout>
  );
};

export default MainLayout;
