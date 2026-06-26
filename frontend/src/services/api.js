import axios from "axios";

const API_URL = "http://localhost:8080/api/";

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use(
  (config) => {
    const user = JSON.parse(localStorage.getItem("user"));
    if (user && user.token) {
      config.headers["Authorization"] = "Bearer " + user.token;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isLoginRequest = requestUrl.includes('auth/login');

    // Chỉ xử lý "hết phiên" khi KHÔNG phải request đăng nhập
    // và người dùng đang thực sự đã đăng nhập (có token trong localStorage)
    if (!isLoginRequest && error.response && (error.response.status === 401 || error.response.status === 403)) {
      const user = JSON.parse(localStorage.getItem('user'));
      if (user && user.token) {
        localStorage.removeItem('user');
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

