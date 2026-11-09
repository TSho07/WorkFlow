import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FolderOutlined,
  CheckSquareOutlined,
  AppstoreOutlined,
  TeamOutlined,
  UserOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
  SunOutlined,
  MoonOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { Layout, Menu, Button, Space, Typography, Dropdown, Tooltip, Avatar } from 'antd';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import authService from '../services/auth.service';
import NotificationBell from '../components/NotificationBell';
import TwoFactorModal from '../components/TwoFactorModal';
import { useThemeMode } from '../App';
import { RoleBadge } from '../components/ui/StatusBadge';

const { Header, Content, Sider } = Layout;
const { Text } = Typography;

function getItem(label, key, icon, children) {
  return { key, icon, children, label };
}

const items = [
  getItem('Bảng điều khiển', '/', <AppstoreOutlined />),
  getItem('Dự án', '/projects', <FolderOutlined />),
  getItem('Công việc', '/tasks', <CheckSquareOutlined />),
  getItem('Người dùng', '/users', <TeamOutlined />),
];

const MainLayout = ({ children }) => {
  const { t, i18n } = useTranslation();
  const { isDarkMode, toggleTheme } = useThemeMode();
  const [collapsed, setCollapsed] = useState(false);
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const user = authService.getCurrentUser();
  const isAdmin = user?.role === 'ROLE_ADMIN';

  const menuItems = items
    .filter((item) => {
      if (isAdmin && (item.key === '/' || item.key === '/projects' || item.key === '/tasks')) {
        return false;
      }
      return true;
    })
    .map((item) => {
      let key = '';
      if (item.key === '/') key = 'dashboard';
      if (item.key === '/projects') key = 'projects';
      if (item.key === '/tasks') key = 'tasks';
      if (item.key === '/users') key = 'users';
      return {
        ...item,
        label: <Link to={item.key}>{t(`menu.${key}`)}</Link>,
      };
    });

  const handleLogout = () => {
    authService.logout();
    navigate('/login');
  };

  if (!user) {
    navigate('/login');
    return null;
  }

  const selectedKey = location.pathname.startsWith('/tasks') ? '/tasks' : location.pathname;

  const currentPageLabel = (() => {
    if (selectedKey === '/') return t('menu.dashboard');
    if (selectedKey === '/projects') return t('menu.projects');
    if (selectedKey === '/tasks') return t('menu.tasks');
    if (selectedKey === '/users') return t('menu.users');
    return '';
  })();

  const userMenu = [
    {
      key: 'profile',
      label: (
        <div style={{ padding: '4px 2px', minWidth: 160 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{user.fullName}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontFamily: 'var(--font-mono)' }}>
            @{user.username}
          </div>
          <RoleBadge role={user.role} />
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: '2fa',
      label: t('twoFactor.settings', 'Bảo mật 2 lớp (2FA)'),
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
    <Layout style={{ minHeight: '100vh', background: 'var(--bg-canvas)' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={216}
        collapsedWidth={60}
        className="workflow-sider"
        style={{
          overflow: 'hidden',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 1000,
          background: 'var(--bg-sidebar)',
          borderRight: '1px solid var(--border-default)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
          }}
        >
          <div>
            {/* Brand Header */}
            <div
              style={{
                height: 52,
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'space-between',
                padding: collapsed ? '0' : '0 14px',
                borderBottom: '1px solid var(--border-default)',
                marginBottom: 8,
              }}
            >
              <Link
                to={isAdmin ? '/users' : '/'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  textDecoration: 'none',
                  color: 'inherit',
                }}
              >
                <img
                  src="/Logo.png"
                  alt="WorkFlow"
                  style={{ height: 22, width: 22, objectFit: 'contain', borderRadius: 4 }}
                />
                {!collapsed && (
                  <span
                    style={{
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                      fontSize: 14,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    WorkFlow
                  </span>
                )}
              </Link>
            </div>

            {/* Navigation */}
            <nav aria-label="Main Navigation">
              <Menu
                mode="inline"
                selectedKeys={[selectedKey]}
                items={menuItems}
              />
            </nav>
          </div>

          {/* Bottom Sider Collapse Button */}
          <div
            style={{
              padding: 8,
              borderTop: '1px solid var(--border-default)',
              display: 'flex',
              justifyContent: collapsed ? 'center' : 'flex-start',
            }}
          >
            <Button
              type="text"
              onClick={() => setCollapsed(!collapsed)}
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              style={{
                width: '100%',
                justifyContent: collapsed ? 'center' : 'flex-start',
                color: 'var(--text-secondary)',
                fontSize: 12,
                height: 32,
              }}
            >
              {!collapsed && (i18n.language === 'en' ? 'Collapse sidebar' : 'Thu gọn thanh bên')}
            </Button>
          </div>
        </div>
      </Sider>

      <Layout
        style={{
          marginLeft: collapsed ? 60 : 216,
          transition: 'margin-left 0.16s var(--ease-standard)',
          background: 'var(--bg-canvas)',
          minHeight: '100vh',
        }}
      >
        <Header
          style={{
            padding: '0 24px',
            height: 52,
            lineHeight: '52px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-default)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            position: 'sticky',
            top: 0,
            zIndex: 900,
          }}
        >
          {/* Breadcrumb-style context */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>WorkFlow</span>
            <span style={{ color: 'var(--border-strong)' }}>/</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{currentPageLabel}</span>
          </div>

          {/* Right Toolbar */}
          <Space size={6} align="center">
            <Button
              type="text"
              size="small"
              aria-label="Toggle language"
              onClick={() => i18n.changeLanguage(i18n.language === 'en' ? 'vi' : 'en')}
              style={{
                fontWeight: 600,
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-secondary)',
                height: 28,
                padding: '0 8px',
                border: '1px solid var(--border-default)',
                background: 'var(--bg-surface)',
              }}
            >
              {i18n.language === 'en' ? 'EN' : 'VI'}
            </Button>

            <Tooltip title={isDarkMode ? 'Light mode' : 'Dark mode'}>
              <Button
                type="text"
                className="ds-icon-btn"
                aria-label="Toggle theme"
                onClick={toggleTheme}
                icon={
                  isDarkMode ? (
                    <SunOutlined style={{ fontSize: 14, color: 'var(--text-secondary)' }} />
                  ) : (
                    <MoonOutlined style={{ fontSize: 14, color: 'var(--text-secondary)' }} />
                  )
                }
              />
            </Tooltip>

            <NotificationBell />

            <div style={{ width: 1, height: 18, background: 'var(--border-default)', margin: '0 4px' }} />

            <Dropdown menu={{ items: userMenu }} trigger={['click']} placement="bottomRight">
              <button
                type="button"
                aria-label="Tài khoản người dùng"
                style={{
                  cursor: 'pointer',
                  padding: '3px 8px 3px 4px',
                  borderRadius: 'var(--radius-md)',
                  background: 'transparent',
                  border: '1px solid transparent',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  height: 32,
                  color: 'var(--text-primary)',
                  transition: 'background 0.12s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-subtle)';
                  e.currentTarget.style.borderColor = 'var(--border-default)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.borderColor = 'transparent';
                }}
              >
                <Avatar
                  size={22}
                  style={{
                    backgroundColor: 'var(--zinc-800)',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 600,
                    borderRadius: 4,
                  }}
                >
                  {user.fullName ? user.fullName.charAt(0).toUpperCase() : <UserOutlined />}
                </Avatar>
                <Text style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 500 }}>
                  {user.fullName}
                </Text>
              </button>
            </Dropdown>
          </Space>
        </Header>

        {/* Direct Canvas Content — No double boxed wrapper */}
        <Content style={{ padding: '24px 28px 40px', maxWidth: 1400, width: '100%', margin: '0 auto' }}>
          <main>{children}</main>
        </Content>
      </Layout>

      <TwoFactorModal open={twoFactorOpen} onCancel={() => setTwoFactorOpen(false)} />
    </Layout>
  );
};

export default MainLayout;
