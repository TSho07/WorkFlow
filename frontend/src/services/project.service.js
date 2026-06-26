import api from "./api";

const getAllProjects = () => {
  return api.get("projects");
};

const createProject = (projectData) => {
  return api.post("projects", projectData);
};

const updateProject = (id, projectData) => {
  return api.put(`projects/${id}`, projectData);
};

const deleteProject = (id) => {
  return api.delete(`projects/${id}`);
};

const addMember = (projectId, userId) => {
  return api.post(`projects/${projectId}/members/${userId}`);
};

const removeMember = (projectId, userId) => {
  return api.delete(`projects/${projectId}/members/${userId}`);
};

const getBusyUsers = () => {
  return api.get("projects/busy-users");
};

const getProjectReport = (id) => {
  return api.get(`projects/${id}/report`);
};

const projectService = {
  getAllProjects,
  createProject,
  updateProject,
  deleteProject,
  addMember,
  removeMember,
  getBusyUsers,
  getProjectReport,
};

export default projectService;
