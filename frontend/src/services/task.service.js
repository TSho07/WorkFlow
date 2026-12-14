import api from './api';

const getAllTasks = () => {
  return api.get('tasks');
};

const getTaskById = (id) => {
  return api.get(`tasks/${id}`);
};

const getTasksByProject = (projectId) => {
  return api.get(`tasks/project/${projectId}`);
};

const createTask = (projectId, task) => {
  return api.post(`tasks/project/${projectId}`, task);
};

const updateTask = (id, task) => {
  return api.put(`tasks/${id}`, task);
};

const assignTask = (id, userId) => {
  return api.patch(`tasks/${id}/assign/${userId}`);
};

const previewAutoAssign = (projectId, payload = {}) => {
  return api.post(`tasks/project/${projectId}/auto-assign/preview`, payload);
};

const autoAssignTask = (taskId, includeManagers = false) => {
  return api.post(`tasks/${taskId}/auto-assign?includeManagers=${includeManagers}`);
};

const autoAssignAllInProject = (projectId, includeManagers = false) => {
  return api.post(`tasks/project/${projectId}/auto-assign-all?includeManagers=${includeManagers}`);
};

const updateStatus = (id, status) => {
  return api.patch(`tasks/${id}/status`, { status });
};

const updateProgress = (id, progress) => {
  return api.patch(`tasks/${id}/progress`, { progress });
};

const getReports = (id) => {
  return api.get(`tasks/${id}/reports`);
};

const deleteTask = (id) => {
  return api.delete(`tasks/${id}`);
};

const getComments = (taskId) => {
  return api.get(`tasks/${taskId}/comments`);
};

const createComment = (taskId, content) => {
  return api.post(`tasks/${taskId}/comments`, { content });
};

const updateComment = (commentId, content) => {
  return api.put(`tasks/comments/${commentId}`, { content });
};

const deleteComment = (commentId) => {
  return api.delete(`tasks/comments/${commentId}`);
};

const getActivities = (taskId) => {
  return api.get(`tasks/${taskId}/activities`);
};


const taskService = {
  getAllTasks,
  getTaskById,
  getTasksByProject,
  createTask,
  updateTask,
  assignTask,
  previewAutoAssign,
  autoAssignTask,
  autoAssignAllInProject,
  updateStatus,
  updateProgress,
  getReports,
  deleteTask,
  getComments,
  createComment,
  updateComment,
  deleteComment,
  getActivities,
};

export default taskService;

