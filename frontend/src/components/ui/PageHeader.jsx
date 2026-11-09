import React from 'react';
import { Typography, Space } from 'antd';

const { Title, Text } = Typography;

/**
 * Clean Workspace PageHeader Pattern (Linear / GitHub Primer style)
 */
const PageHeader = ({ title, subtitle, badge, extra }) => {
  return (
    <header className="ds-page-header">
      <div className="ds-page-header-titles">
        <Space align="center" size={8} wrap>
          <Title
            level={4}
            style={{
              margin: 0,
              fontWeight: 600,
              fontSize: 18,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
            }}
          >
            {title}
          </Title>
          {badge}
        </Space>
        {subtitle && (
          <Text style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {subtitle}
          </Text>
        )}
      </div>
      {extra && (
        <div className="ds-page-header-actions">
          {extra}
        </div>
      )}
    </header>
  );
};

export default PageHeader;
