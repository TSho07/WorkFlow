import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Typography, message, Alert } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import authService from '../services/auth.service';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
const { Title, Text } = Typography;

const LoginPage = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  // Kiểm tra có phải bị redirect do hết phiên không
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
        setLoginError(backendMsg || t('common.loginFailed', 'Tên đăng nhập hoặc mật khẩu không đúng!'));
      } else if (error.response?.status === 403) {
        setLoginError(t('common.accountDisabled', 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên!'));
      } else {
        setLoginError(t('common.serverError', 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau!'));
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
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'linear-gradient(135deg, #f0f4ff 0%, #fafafa 100%)', position: 'relative' }}>
      <Button 
        type="text" 
        onClick={toggleLanguage}
        style={{ position: 'absolute', top: 24, right: 24, display: 'flex', alignItems: 'center', gap: 4, background: '#ffffff', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', borderRadius: 20 }}
      >
        {i18n.language === 'en' ? '🇬🇧 EN' : '🇻🇳 VI'}
      </Button>
      <Card style={{ width: 420, boxShadow: '0 8px 32px rgba(99,102,241,0.12)', borderRadius: 16, border: '1px solid #e8ecf5' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Title level={2} style={{ margin: 0, color: '#0f172a' }}>{t('common.loginTitle')}</Title>
          <Text type="secondary" style={{ fontSize: 14 }}>{t('common.loginSubtitle')}</Text>
        </div>

        {/* Thông báo hết phiên */}
        {isExpired && !mfaRequired && (
          <Alert
            message={t('common.sessionExpired', 'Phiên làm việc đã hết hạn')}
            description={t('common.sessionExpiredDesc', 'Vui lòng đăng nhập lại để tiếp tục.')}
            type="warning"
            showIcon
            style={{ marginBottom: 20, borderRadius: 8 }}
          />
        )}

        {/* Thông báo lỗi đăng nhập */}
        {loginError && (
          <Alert
            message={loginError}
            type="error"
            showIcon
            style={{ marginBottom: 20, borderRadius: 8 }}
            closable
            onClose={() => setLoginError('')}
          />
        )}

        {!mfaRequired ? (
          <Form
            name="login"
            onFinish={onFinish}
            autoComplete="off"
            layout="vertical"
          >
            <Form.Item
              name="username"
              rules={[{ required: true, message: t('users.requiredUsername') }]}
            >
              <Input prefix={<UserOutlined />} placeholder={t('users.username')} size="large" />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: t('users.requiredPassword') }]}
            >
              <Input.Password prefix={<LockOutlined />} placeholder={t('users.password')} size="large" />
            </Form.Item>

            <Form.Item>
              <Button type="primary" htmlType="submit" style={{ width: '100%' }} size="large" loading={loading}>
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
          >
            <Text style={{ display: 'block', marginBottom: 16, textAlign: 'center' }}>
              {t('twoFactor.loginInstruction')}
            </Text>
            <Form.Item
              name="code"
              rules={[{ required: true, message: t('twoFactor.requireCode') }]}
            >
              <Input placeholder={t('twoFactor.placeholder')} size="large" maxLength={6} style={{ textAlign: 'center', fontSize: 18, letterSpacing: 4 }} />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" style={{ width: '100%', marginBottom: 12 }} size="large" loading={loading}>
                {t('twoFactor.verifyBtn')}
              </Button>
              <Button type="default" onClick={() => { setMfaRequired(false); setLoginError(''); }} style={{ width: '100%' }} size="large">
                {t('twoFactor.backBtn')}
              </Button>
            </Form.Item>
          </Form>
        )}
      </Card>
    </div>
  );
};

export default LoginPage;

