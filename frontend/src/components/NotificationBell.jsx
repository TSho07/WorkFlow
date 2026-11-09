import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Badge, Button, Popover, Typography, Space, Tooltip, Tag, Skeleton } from 'antd';
import {
  BellOutlined,
  DeleteOutlined,
  FileTextOutlined,
  MessageOutlined,
  UserAddOutlined,
  TrophyOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import notificationService from '../services/notification.service';
import EmptyState from './ui/EmptyState';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/vi';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const { Text } = Typography;

const POLL_INTERVAL = 30000;

const TYPE_CONFIG = {
  TASK_ASSIGNED: {
    icon: <UserAddOutlined style={{ color: 'var(--brand-primary)' }} />,
    color: 'var(--brand-primary)',
    bg: 'var(--bg-brand-subtle)',
  },
  COMMENT_ADDED: {
    icon: <MessageOutlined style={{ color: 'var(--status-warning)' }} />,
    color: 'var(--status-warning)',
    bg: 'var(--status-warning-bg)',
  },
  REPORT_UPLOADED: {
    icon: <FileTextOutlined style={{ color: 'var(--status-success)' }} />,
    color: 'var(--status-success)',
    bg: 'var(--status-success-bg)',
  },
  PROGRESS_UPDATED: {
    icon: <TrophyOutlined style={{ color: 'var(--status-info)' }} />,
    color: 'var(--status-info)',
    bg: 'var(--status-info-bg)',
  },
  DEFAULT: {
    icon: <BellOutlined style={{ color: 'var(--text-secondary)' }} />,
    color: 'var(--text-secondary)',
    bg: 'var(--bg-subtle)',
  },
};

const NotificationItem = ({ notification, onRead, onDelete }) => {
  const navigate = useNavigate();
  const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.DEFAULT;

  const handleClick = () => {
    if (!notification.read) onRead(notification.id);
    if (notification.taskId) navigate(`/tasks/edit/${notification.taskId}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <div
      role={notification.taskId ? 'button' : 'listitem'}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      style={{
        display: 'flex',
        gap: 12,
        padding: '12px 16px',
        cursor: notification.taskId ? 'pointer' : 'default',
        background: notification.read ? 'transparent' : 'var(--bg-brand-subtle)',
        borderRadius: 'var(--radius-md)',
        borderLeft: `3px solid ${notification.read ? 'transparent' : config.color}`,
        transition: 'background var(--duration-fast) var(--ease-standard)',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'var(--bg-subtle)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = notification.read ? 'transparent' : 'var(--bg-brand-subtle)';
      }}
    >
      <div style={{
        width: 36, height: 36,
        borderRadius: 'var(--radius-full)',
        background: config.bg,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {config.icon}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <Text
            strong={!notification.read}
            style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: '18px' }}
          >
            {notification.title}
          </Text>
          {!notification.read && (
            <span
              aria-label="Chưa đọc"
              style={{
                width: 8, height: 8, borderRadius: '50%',
                background: config.color, flexShrink: 0, marginTop: 5,
              }}
            />
          )}
        </div>
        <Text style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginTop: 2, lineHeight: '16px' }}>
          {notification.message}
        </Text>
        <Text style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
          {dayjs(notification.createdAt).fromNow()}
        </Text>
      </div>

      <Tooltip title="Xóa thông báo">
        <Button
          type="text"
          size="small"
          aria-label="Xóa thông báo"
          icon={<DeleteOutlined />}
          style={{ flexShrink: 0, color: 'var(--text-muted)', opacity: 0 }}
          className="notif-delete-btn"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(notification.id);
          }}
        />
      </Tooltip>
    </div>
  );
};

const NotificationBell = () => {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const pollingRef = useRef(null);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res.data.count || 0);
    } catch {
      // Silently ignore background poll error
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.getNotifications();
      setNotifications(res.data);
      const unread = res.data.filter(n => !n.read).length;
      setUnreadCount(unread);
    } catch {
      // Silently ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    pollingRef.current = setInterval(fetchUnreadCount, POLL_INTERVAL);
    return () => clearInterval(pollingRef.current);
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (open) fetchNotifications();
  }, [open, fetchNotifications]);

  const handleMarkAsRead = async (id) => {
    await notificationService.markAsRead(id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const handleMarkAllAsRead = async () => {
    await notificationService.markAllAsRead();
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const handleDelete = async (id) => {
    const notif = notifications.find(n => n.id === id);
    await notificationService.deleteNotification(id);
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (notif && !notif.read) setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const content = (
    <div style={{ width: 380, maxHeight: 520, display: 'flex', flexDirection: 'column', background: 'var(--bg-surface)' }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '14px 16px 10px', borderBottom: '1px solid var(--border-default)',
      }}>
        <Space>
          <Text strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>Thông báo</Text>
          {unreadCount > 0 && (
            <Tag color="processing" style={{ borderRadius: 99, fontWeight: 600, fontSize: 11, margin: 0 }}>
              {unreadCount} mới
            </Tag>
          )}
        </Space>
        {unreadCount > 0 && (
          <Button
            type="link"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={handleMarkAllAsRead}
            style={{ color: 'var(--brand-primary)', padding: 0, fontSize: 12 }}
          >
            Đánh dấu đã đọc tất cả
          </Button>
        )}
      </div>

      <div role="list" style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
        {loading ? (
          <div style={{ padding: '12px 8px' }}>
            <Skeleton active avatar paragraph={{ rows: 2 }} />
            <Skeleton active avatar paragraph={{ rows: 2 }} />
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            title="Chưa có thông báo mới"
            description="Khi có công việc được giao hoặc bình luận mới, bạn sẽ nhận được thông báo tại đây."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {notifications.slice(0, 20).map(notif => (
              <NotificationItem
                key={notif.id}
                notification={notif}
                onRead={handleMarkAsRead}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="bottomRight"
      arrow={false}
      styles={{
        body: {
          padding: 0,
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          border: '1px solid var(--border-default)',
          overflow: 'hidden',
        },
      }}
    >
      <Badge count={unreadCount} size="small" offset={[-2, 2]}>
        <Button
          type="text"
          className="ds-icon-btn"
          aria-label={`Thông báo (${unreadCount} chưa đọc)`}
          icon={
            <BellOutlined
              style={{
                fontSize: 17,
                color: unreadCount > 0 ? 'var(--brand-primary)' : 'var(--text-secondary)',
                animation: unreadCount > 0 ? 'bell-shake 1s ease infinite' : 'none',
              }}
            />
          }
          style={{
            background: unreadCount > 0 ? 'var(--bg-brand-subtle)' : 'transparent',
          }}
        />
      </Badge>
    </Popover>
  );
};

export default NotificationBell;
