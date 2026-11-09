import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Clean Status, Priority & Role Badges (Linear / GitHub Primer style)
 * Uses subtle dot indicators and crisp borders instead of noisy spinning icons.
 */
const STATUS_STYLE = {
  ACTIVE: { dot: '#2563eb', text: 'var(--status-info)', bg: 'var(--status-info-bg)', border: 'rgba(37, 99, 235, 0.2)' },
  NEW: { dot: '#71717a', text: 'var(--text-secondary)', bg: 'var(--bg-subtle)', border: 'var(--border-default)' },
  IN_PROGRESS: { dot: '#d97706', text: 'var(--status-warning)', bg: 'var(--status-warning-bg)', border: 'rgba(217, 119, 6, 0.22)' },
  DONE: { dot: '#059669', text: 'var(--status-success)', bg: 'var(--status-success-bg)', border: 'rgba(5, 150, 105, 0.22)' },
  COMPLETED: { dot: '#059669', text: 'var(--status-success)', bg: 'var(--status-success-bg)', border: 'rgba(5, 150, 105, 0.22)' },
  CLOSED: { dot: '#059669', text: 'var(--status-success)', bg: 'var(--status-success-bg)', border: 'rgba(5, 150, 105, 0.22)' },
  SUSPENDED: { dot: '#d97706', text: 'var(--status-warning)', bg: 'var(--status-warning-bg)', border: 'rgba(217, 119, 6, 0.22)' },
  CANCELLED: { dot: '#dc2626', text: 'var(--status-danger)', bg: 'var(--status-danger-bg)', border: 'rgba(220, 38, 38, 0.22)' },
};

const PRIORITY_STYLE = {
  HIGH: { color: 'var(--status-danger)', bg: 'var(--status-danger-bg)', border: 'rgba(220, 38, 38, 0.2)', key: 'priorityHigh', fallback: 'High' },
  MEDIUM: { color: 'var(--status-warning)', bg: 'var(--status-warning-bg)', border: 'rgba(217, 119, 6, 0.2)', key: 'priorityMedium', fallback: 'Medium' },
  LOW: { color: 'var(--text-secondary)', bg: 'var(--bg-subtle)', border: 'var(--border-default)', key: 'priorityLow', fallback: 'Low' },
};

const ROLE_STYLE = {
  ROLE_ADMIN: { key: 'role.admin', fallback: 'Admin' },
  ROLE_HEAD: { key: 'role.head', fallback: 'Head' },
  ROLE_MANAGER: { key: 'role.manager', fallback: 'Manager' },
  ROLE_EMPLOYEE: { key: 'role.employee', fallback: 'Employee' },
};

export const StatusBadge = ({ status }) => {
  const { t } = useTranslation();
  const s = STATUS_STYLE[status] || STATUS_STYLE.NEW;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '2px 8px',
        fontSize: 12,
        fontWeight: 500,
        lineHeight: '18px',
        borderRadius: 4,
        color: s.text,
        backgroundColor: s.bg,
        border: `1px solid ${s.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          backgroundColor: s.dot,
          flexShrink: 0,
        }}
      />
      {t(`status.${status}`, status)}
    </span>
  );
};

export const PriorityBadge = ({ priority = 'MEDIUM' }) => {
  const { t } = useTranslation();
  const p = PRIORITY_STYLE[priority] || PRIORITY_STYLE.MEDIUM;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '1px 7px',
        fontSize: 11,
        fontWeight: 500,
        lineHeight: '18px',
        borderRadius: 4,
        color: p.color,
        backgroundColor: p.bg,
        border: `1px solid ${p.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {t(`tasks.${p.key}`, p.fallback)}
    </span>
  );
};

export const RoleBadge = ({ role }) => {
  const { t } = useTranslation();
  const r = ROLE_STYLE[role] || { key: role, fallback: role };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '1px 7px',
        fontSize: 11,
        fontWeight: 500,
        lineHeight: '18px',
        borderRadius: 4,
        color: 'var(--text-secondary)',
        backgroundColor: 'var(--bg-subtle)',
        border: '1px solid var(--border-default)',
        whiteSpace: 'nowrap',
      }}
    >
      {t(r.key, r.fallback)}
    </span>
  );
};

export default StatusBadge;
