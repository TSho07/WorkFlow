import React from 'react';
import { Empty, Button, Typography } from 'antd';

const { Text } = Typography;

/**
 * Accessible EmptyState Pattern with Voice & Tone microcopy and actionable CTA
 */
const EmptyState = ({ title, description, actionLabel, onAction, icon }) => {
  return (
    <div style={{ padding: 'var(--space-8) var(--space-4)', textAlign: 'center' }}>
      <Empty
        image={icon || Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
            {title && (
              <Text strong style={{ fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
                {title}
              </Text>
            )}
            {description && (
              <Text type="secondary" style={{ fontSize: 'var(--text-xs)' }}>
                {description}
              </Text>
            )}
          </div>
        }
      >
        {actionLabel && onAction && (
          <Button type="primary" onClick={onAction} style={{ marginTop: 8 }}>
            {actionLabel}
          </Button>
        )}
      </Empty>
    </div>
  );
};

export default EmptyState;
