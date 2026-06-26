import api from "./api";

const register = (username, email, password, fullName, role) => {
  return api.post("auth/signup", {
    username,
    email,
    password,
    fullName,
    role,
  });
};

const getAllUsers = () => {
  return api.get("users");
};

const updateUser = (id, userData) => {
  return api.put(`users/${id}`, userData);
};

const deleteUser = (id) => {
  return api.delete(`users/${id}`);
};

const userService = {
  register,
  getAllUsers,
  updateUser,
  deleteUser,
};

export default userService;
