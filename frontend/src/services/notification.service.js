import api from './api';

const getNotifications = () => api.get('notifications');

const getUnreadCount = () => api.get('notifications/unread-count');

const markAsRead = (id) => api.put(`notifications/${id}/read`);

const markAllAsRead = () => api.put('notifications/read-all');

const deleteNotification = (id) => api.delete(`notifications/${id}`);

const notificationService = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};

export default notificationService;
