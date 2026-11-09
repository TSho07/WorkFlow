import React, { useState } from 'react';
import { Form, Input, Button, Typography, message, Alert, Space } from 'antd';
import { SunOutlined, MoonOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import authService from '../services/auth.service';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useThemeMode } from '../App';

const { Title, Text } = Typography;

const LoginPage = () => {
  const { t } = useTranslation();
  const { isDarkMode, toggleTheme } = useThemeMode();
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const isExpired = new URLSearchParams(location.search).get('expired') === '1';

  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaUsername, setMfaUsername] = useState('');

  const onFinish = async (values) => {
    setLoading(true);
    setLoginError('');
    try {
      const response = await authService.login(values.username, values.password);
      if (response.mfaRequired) {
        setMfaRequired(true);
        setMfaUsername(response.username);
      } else {
        message.success(t('common.loginSuccess'));
        if (response.role === 'ROLE_ADMIN') {
          navigate('/users');
        } else {
          navigate('/');
        }
      }
    } catch (error) {
      const backendMsg = error.response?.data?.message;
      if (error.response?.status === 401 || error.response?.status === 400) {
        setLoginError(backendMsg || t('common.loginFailed', 'Tên đăng nhập hoặc mật khẩu chưa chính xác.'));
      } else if (error.response?.status === 403) {
        setLoginError(t('common.accountDisabled', 'Tài khoản của bạn hiện đang tạm khóa.'));
      } else {
        setLoginError(t('common.serverError', 'Không thể kết nối đến máy chủ WorkFlow.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const onVerify2FA = async (values) => {
    setLoading(true);
    setLoginError('');
    try {
      const response = await authService.verify2FA(mfaUsername, values.code);
      message.success(t('common.loginSuccess'));
      if (response.role === 'ROLE_ADMIN') {
        navigate('/users');
      } else {
        navigate('/');
      }
    } catch (error) {
      const backendMsg = error.response?.data?.message;
      setLoginError(backendMsg || t('twoFactor.invalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'en' ? 'vi' : 'en');
  };

  return (
    <main
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        padding: 24,
        background: 'var(--bg-canvas)',
        position: 'relative',
      }}
    >
      {/* Top-right Utility Bar */}
      <div style={{ position: 'absolute', top: 20, right: 24, display: 'flex', gap: 6 }}>
        <Button
          type="default"
          size="small"
          className="ds-icon-btn"
          aria-label="Toggle color theme"
          onClick={toggleTheme}
          icon={isDarkMode ? <SunOutlined style={{ fontSize: 13 }} /> : <MoonOutlined style={{ fontSize: 13 }} />}
        />
        <Button
          type="default"
          size="small"
          aria-label="Toggle language"
          onClick={toggleLanguage}
          style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600, height: 32 }}
        >
          {i18n.language === 'en' ? 'EN' : 'VI'}
        </Button>
      </div>

      <div
        style={{
          width: '100%',
          maxWidth: 360,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-lg)',
          padding: '28px 24px',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <img src="/Logo.png" alt="WorkFlow" style={{ width: 22, height: 22, objectFit: 'contain' }} />
            <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              WorkFlow
            </span>
          </div>
          <Title level={4} style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 600, fontSize: 18 }}>
            {mfaRequired ? t('twoFactor.title', 'Xác thực 2 bước') : t('common.loginTitle')}
          </Title>
          <Text style={{ fontSize: 13, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
            {mfaRequired ? t('twoFactor.loginInstruction') : t('common.loginSubtitle')}
          </Text>
        </div>

        {isExpired && !mfaRequired && (
          <Alert
            message={t('common.sessionExpired', 'Phiên đăng nhập đã hết hạn')}
            type="warning"
            showIcon
            style={{ marginBottom: 16, borderRadius: 'var(--radius-md)', fontSize: 12 }}
          />
        )}

        {loginError && (
          <Alert
            message={loginError}
            type="error"
            showIcon
            style={{ marginBottom: 16, borderRadius: 'var(--radius-md)', fontSize: 12 }}
            closable
            onClose={() => setLoginError('')}
          />
        )}

        {!mfaRequired ? (
          <Form
            name="login"
            onFinish={onFinish}
            autoComplete="on"
            layout="vertical"
            requiredMark={false}
          >
            <Form.Item
              name="username"
              label={<span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)' }}>{t('users.username')}</span>}
              rules={[{ required: true, message: t('users.requiredUsername') }]}
              style={{ marginBottom: 14 }}
            >
              <Input
                placeholder="username"
                autoFocus
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)' }}>{t('users.password')}</span>}
              rules={[{ required: true, message: t('users.requiredPassword') }]}
              style={{ marginBottom: 20 }}
            >
              <Input.Password
                placeholder="••••••••"
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" block loading={loading}>
                {t('common.login')}
              </Button>
            </Form.Item>
          </Form>
        ) : (
          <Form
            name="verify2fa"
            onFinish={onVerify2FA}
            autoComplete="off"
            layout="vertical"
            requiredMark={false}
          >
            <Form.Item
              name="code"
              label={<span className="sr-only">Mã xác thực 6 chữ số</span>}
              rules={[{ required: true, message: t('twoFactor.requireCode') }]}
            >
              <Input
                placeholder="000000"
                maxLength={6}
                autoFocus
                style={{
                  textAlign: 'center',
                  fontSize: 18,
                  letterSpacing: 6,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                }}
              />
            </Form.Item>
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              <Button type="primary" htmlType="submit" block loading={loading}>
                {t('twoFactor.verifyBtn')}
              </Button>
              <Button
                type="default"
                onClick={() => {
                  setMfaRequired(false);
                  setLoginError('');
                }}
                block
              >
                {t('twoFactor.backBtn')}
              </Button>
            </Space>
          </Form>
        )}
      </div>
    </main>
  );
};

export default LoginPage;
