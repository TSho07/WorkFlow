import React, { useState, useEffect } from 'react';
import { Modal, Button, Spin, Input, message, Typography, Steps, Space } from 'antd';
import { SafetyCertificateOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import authService from '../services/auth.service';

const { Text, Title, Paragraph } = Typography;

const TwoFactorModal = ({ open, onCancel }) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [qrCode, setQrCode] = useState(null);
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState(0); // 0: init, 1: show QR, 2: verify

  useEffect(() => {
    if (open) {
      setStep(0);
      setQrCode(null);
      setSecret('');
      setCode('');
    }
  }, [open]);

  const handleSetup = async () => {
    setLoading(true);
    try {
      const res = await authService.setup2FA();
      setQrCode(res.data.qrCode);
      setSecret(res.data.secret);
      setStep(1);
    } catch (err) {
      message.error(t('twoFactor.setupError'));
    } finally {
      setLoading(false);
    }
  };

  const handleEnable = async () => {
    if (!code || code.length !== 6) {
      message.error(t('twoFactor.requireCode'));
      return;
    }
    setLoading(true);
    try {
      await authService.enable2FA(code);
      message.success(t('twoFactor.enableSuccess'));
      onCancel(); // Close modal
    } catch (err) {
      message.error(t('twoFactor.invalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    setLoading(true);
    try {
      await authService.disable2FA();
      message.success(t('twoFactor.disableSuccess'));
      onCancel();
    } catch (err) {
      message.error(t('twoFactor.disableError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SafetyCertificateOutlined style={{ color: '#10b981', fontSize: 24 }} />
          <span>{t('twoFactor.title')}</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
    >
      <div style={{ marginTop: 24, textAlign: 'center' }}>
        {step === 0 && (
          <div>
            <Paragraph>
              {t('twoFactor.description')}
            </Paragraph>
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <Button type="primary" onClick={handleSetup} loading={loading} block size="large">
                {t('twoFactor.setup')}
              </Button>
              <Button danger onClick={handleDisable} loading={loading} block>
                {t('twoFactor.disable')}
              </Button>
            </Space>
          </div>
        )}

        {step === 1 && (
          <div>
            <Steps current={0} size="small" items={[{ title: t('twoFactor.step1') }, { title: t('twoFactor.step2') }]} style={{ marginBottom: 24 }} />
            <Text>{t('twoFactor.scanInstruction')}</Text>
            <div style={{ margin: '20px 0', padding: 16, background: '#f8fafc', borderRadius: 8, display: 'inline-block' }}>
              {qrCode ? (
                <img src={qrCode} alt="QR Code" style={{ width: 180, height: 180 }} />
              ) : (
                <Spin />
              )}
            </div>
            <Paragraph type="secondary" style={{ fontSize: 12 }}>
              {t('twoFactor.secretKey')} <strong style={{ letterSpacing: 2 }}>{secret}</strong>
            </Paragraph>
            <Button type="primary" block onClick={() => setStep(2)}>
              {t('twoFactor.continue')}
            </Button>
          </div>
        )}

        {step === 2 && (
          <div>
            <Steps current={1} size="small" items={[{ title: t('twoFactor.step1') }, { title: t('twoFactor.step2') }]} style={{ marginBottom: 24 }} />
            <Text>{t('twoFactor.verifyInstruction')}</Text>
            <div style={{ margin: '24px 0' }}>
              <Input 
                value={code} 
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').substring(0, 6))}
                placeholder={t('twoFactor.placeholder')} 
                size="large" 
                style={{ textAlign: 'center', fontSize: 24, letterSpacing: 8, width: 200 }} 
                maxLength={6}
              />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <Button block onClick={() => setStep(1)}>{t('twoFactor.backBtn')}</Button>
              <Button type="primary" block onClick={handleEnable} loading={loading}>{t('twoFactor.confirmEnable')}</Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default TwoFactorModal;
