import React from 'react';
import { Tag, Tooltip, Space, Typography } from 'antd';
import { ThunderboltOutlined, CheckCircleFilled } from '@ant-design/icons';

const { Text } = Typography;

/**
 * Hiển thị bảng xếp hạng ứng viên từ thuật toán WMC-AutoAssign
 * cho phép HEAD / MANAGER xem rõ điểm từng tiêu chí và chọn ứng viên.
 */
const AutoAssignPreviewPanel = ({ result, selectedUserId, onSelectCandidate }) => {
  if (!result || !result.candidates || result.candidates.length === 0) {
    return null;
  }

  const weights = result.weightsApplied || {};

  return (
    <div
      style={{
        marginTop: 8,
        marginBottom: 16,
        padding: '12px 14px',
        borderRadius: 8,
        border: '1px solid var(--border-default)',
        background: 'var(--bg-subtle)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        <Space size={6}>
          <ThunderboltOutlined style={{ color: 'var(--status-info)' }} />
          <Text strong style={{ fontSize: 13 }}>Đề xuất tự động phân công (WMC-AutoAssign)</Text>
        </Space>
        <Text type="secondary" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
          Trọng số [{result.priority}]: Tải {Math.round((weights.workload || 0) * 100)}% · Hạn {Math.round((weights.deadline || 0) * 100)}% · Hiệu suất {Math.round((weights.performance || 0) * 100)}% · Ngữ cảnh {Math.round((weights.contextFit || 0) * 100)}%
        </Text>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {result.candidates.slice(0, 5).map((c, idx) => {
          const isSelected = selectedUserId === c.userId;
          const isTop = idx === 0;
          return (
            <div
              key={c.userId}
              onClick={() => onSelectCandidate && onSelectCandidate(c.userId)}
              style={{
                padding: '8px 10px',
                borderRadius: 6,
                border: isSelected ? '1px solid var(--status-info)' : '1px solid var(--border-default)',
                background: isSelected ? 'var(--status-info-bg)' : 'var(--bg-surface)',
                cursor: onSelectCandidate ? 'pointer' : 'default',
                transition: 'border-color 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Space size={6}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', width: 18 }}>
                    #{idx + 1}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                    {c.fullName}
                  </span>
                  {isTop && <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>Đề xuất tốt nhất</Tag>}
                  {isSelected && <CheckCircleFilled style={{ color: 'var(--status-info)', fontSize: 13 }} />}
                </Space>
                <Tooltip title={`Tải: ${c.workloadScore} | Hạn: ${c.deadlineScore} | Hiệu suất: ${c.performanceScore} | Ngữ cảnh: ${c.contextFitScore}`}>
                  <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: 13, color: isTop ? 'var(--status-info)' : 'var(--text-primary)' }}>
                    {c.totalScore}đ
                  </span>
                </Tooltip>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, paddingLeft: 24 }}>
                {c.reason}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AutoAssignPreviewPanel;
