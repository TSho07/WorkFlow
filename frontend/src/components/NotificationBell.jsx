import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Badge, Button, Popover, List, Typography, Space, Tooltip, Empty, Divider, Tag } from 'antd';
import {
  BellOutlined,
  CheckOutlined,
  DeleteOutlined,
  FileTextOutlined,
  MessageOutlined,
  UserAddOutlined,
  TrophyOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import notificationService from '../services/notification.service';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/vi';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const { Text } = Typography;

const POLL_INTERVAL = 30000; // 30 giây poll 1 lần

const TYPE_CONFIG = {
  TASK_ASSIGNED: {
    icon: <UserAddOutlined style={{ color: '#6366f1' }} />,
    color: '#6366f1',
    bg: '#eef2ff',
  },
  COMMENT_ADDED: {
    icon: <MessageOutlined style={{ color: '#f97316' }} />,
    color: '#f97316',
    bg: '#fff7ed',
  },
  REPORT_UPLOADED: {
    icon: <FileTextOutlined style={{ color: '#10b981' }} />,
    color: '#10b981',
    bg: '#f0fdf4',
  },
  PROGRESS_UPDATED: {
    icon: <TrophyOutlined style={{ color: '#eab308' }} />,
    color: '#eab308',
    bg: '#fefce8',
  },
  DEFAULT: {
    icon: <BellOutlined style={{ color: '#64748b' }} />,
    color: '#64748b',
    bg: '#f8fafc',
  },
};

const NotificationItem = ({ notification, onRead, onDelete }) => {
  const navigate = useNavigate();
  const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.DEFAULT;

  const handleClick = () => {
    if (!notification.read) onRead(notification.id);
    if (notification.taskId) navigate(`/tasks/edit/${notification.taskId}`);
  };

  return (
    <div
      onClick={handleClick}
      style={{
        display: 'flex',
        gap: 12,
        padding: '12px 16px',
        cursor: notification.taskId ? 'pointer' : 'default',
        background: notification.read ? 'transparent' : '#f8faff',
        borderRadius: 8,
        borderLeft: `3px solid ${notification.read ? 'transparent' : config.color}`,
        transition: 'background 0.15s',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = '#f1f5f9';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = notification.read ? 'transparent' : '#f8faff';
      }}
    >
      {/* Icon */}
      <div style={{
        width: 36, height: 36,
        borderRadius: '50%',
        background: config.bg,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {config.icon}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <Text
            strong={!notification.read}
            style={{ fontSize: 13, color: '#0f172a', lineHeight: '18px' }}
          >
            {notification.title}
          </Text>
          {!notification.read && (
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: config.color, flexShrink: 0, marginTop: 5
            }} />
          )}
        </div>
        <Text style={{ fontSize: 12, color: '#64748b', display: 'block', marginTop: 2, lineHeight: '16px' }}>
          {notification.message}
        </Text>
        <Text style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginTop: 4 }}>
          {dayjs(notification.createdAt).fromNow()}
        </Text>
      </div>

      {/* Delete button */}
      <Tooltip title="Xóa thông báo">
        <Button
          type="text"
          size="small"
          icon={<DeleteOutlined />}
          style={{ flexShrink: 0, color: '#94a3b8', opacity: 0 }}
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
      // Silently fail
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
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  // Start polling on mount
  useEffect(() => {
    fetchUnreadCount();
    pollingRef.current = setInterval(fetchUnreadCount, POLL_INTERVAL);
    return () => clearInterval(pollingRef.current);
  }, [fetchUnreadCount]);

  // Fetch full list when popover opens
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
    <div style={{ width: 380, maxHeight: 520, display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '14px 16px 10px', borderBottom: '1px solid #f1f5f9',
      }}>
        <Space>
          <Text strong style={{ fontSize: 15, color: '#0f172a' }}>Thông báo</Text>
          {unreadCount > 0 && (
            <Tag color="blue" style={{ borderRadius: 99, fontWeight: 600, fontSize: 11 }}>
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
            style={{ color: '#6366f1', padding: 0, fontSize: 12 }}
          >
            Đọc tất cả
          </Button>
        )}
      </div>

      {/* List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {loading ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
            Đang tải...
          </div>
        ) : notifications.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={<span style={{ fontSize: 13, color: '#94a3b8' }}>Không có thông báo nào</span>}
            style={{ padding: '32px 0' }}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
    <>
      <style>{`
        .notif-item-wrapper:hover .notif-delete-btn {
          opacity: 1 !important;
        }
      `}</style>
      <Popover
        content={content}
        trigger="click"
        open={open}
        onOpenChange={setOpen}
        placement="bottomRight"
        arrow={false}
        overlayStyle={{ padding: 0 }}
        overlayInnerStyle={{
          padding: 0,
          borderRadius: 12,
          boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
        }}
      >
        <Badge count={unreadCount} size="small" offset={[-2, 2]}>
          <Button
            type="text"
            icon={
              <BellOutlined
                style={{
                  fontSize: 18,
                  color: unreadCount > 0 ? '#6366f1' : '#64748b',
                  animation: unreadCount > 0 ? 'bell-shake 1s ease infinite' : 'none',
                }}
              />
            }
            style={{
              width: 38, height: 38,
              borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: unreadCount > 0 ? '#eef2ff' : 'transparent',
            }}
          />
        </Badge>
      </Popover>
    </>
  );
};

export default NotificationBell;
