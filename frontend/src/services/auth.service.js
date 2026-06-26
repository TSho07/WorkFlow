import api from "./api";

const login = (username, password) => {
  return api
    .post("auth/login", {
      username,
      password,
    })
    .then((response) => {
      if (response.data.token) {
        localStorage.setItem("user", JSON.stringify(response.data));
      }
      return response.data;
    });
};

const logout = () => {
  localStorage.removeItem("user");
};

const getCurrentUser = () => {
  return JSON.parse(localStorage.getItem("user"));
};

const verify2FA = (username, code) => {
  return api.post("auth/2fa/verify", { username, code }).then((response) => {
    if (response.data.token) {
      localStorage.setItem("user", JSON.stringify(response.data));
    }
    return response.data;
  });
};

const setup2FA = () => {
  return api.get("auth/2fa/setup");
};

const enable2FA = (code) => {
  return api.post("auth/2fa/enable", { code });
};

const disable2FA = () => {
  return api.post("auth/2fa/disable");
};

const authService = {
  login,
  logout,
  getCurrentUser,
  verify2FA,
  setup2FA,
  enable2FA,
  disable2FA,
};

export default authService;
