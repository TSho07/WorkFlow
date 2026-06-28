# Dự án WorkFlow - Hệ thống Quản lý Công việc


## 1. Yêu cầu hệ thống
*   **Java:** Phiên bản 17 hoặc cao hơn (Dự án hiện đang tương thích tốt với Java 26).
*   **Node.js:** Phiên bản 18 hoặc cao hơn (để chạy Frontend).
*   **Docker:** Để chạy MongoDB.
*   **PostgreSQL:** Đã cài đặt cục bộ trên máy (pgAdmin 4).

## 2. Cài đặt Môi trường

### Bước 1: Khởi động MongoDB (Qua Docker)
Mở terminal tại thư mục gốc của dự án và chạy lệnh:
```powershell
docker-compose up -d
```
Lệnh này sẽ khởi động MongoDB trên cổng `27017`.

### Bước 2: Cấu hình PostgreSQL (Qua pgAdmin 4)
1.  Mở pgAdmin 4.
2.  Tạo một Database mới tên là: `WorkFlowDB`.
3.  Kiểm tra mật khẩu của user `postgres`. Nếu mật khẩu khác với `password`, bệ hạ vui lòng cập nhật trong file:
    `src/main/resources/application.properties` tại dòng `spring.datasource.password`.

### Bước 3: Chạy Backend (Spring Boot)
Tại thư mục gốc, chạy lệnh:
```powershell
./mvnw spring-boot:run
```
Hệ thống sẽ tự động tạo các bảng dữ liệu và tài khoản mẫu vào PostgreSQL. Backend sẽ chạy tại: `http://localhost:8080`.

### Bước 4: Chạy Frontend (React + Vite)
Di chuyển vào thư mục `frontend`, cài đặt thư viện và khởi động:
```powershell
cd frontend
npm install
npm run dev
```
Giao diện sẽ hiển thị tại: `http://localhost:5173`.

## 3. Danh sách Tài khoản Thử nghiệm (Test Accounts)

Tất cả các tài khoản dưới đây đã được khởi tạo sẵn với mật khẩu mặc định.

| Vai trò | Tên đăng nhập | Mật khẩu | Tên hiển thị |
| :--- | :--- | :--- | :--- |
| **Quản trị viên** | `admin` | `admin123` | Quản trị viên hệ thống |
| **Quản lý** | `manager` | `manager123` | Quản lý dự án |
| **Nhân viên** | `employee` | `employee123` | Nhân viên chính thức |

## 4. Công nghệ sử dụng
*   **Backend:** Java 17+, Spring Boot 3, Spring Security, JWT, JPA (Hibernate), MongoDB Driver.
*   **Frontend:** ReactJS, Vite, Ant Design (Antd), Axios.
*   **Database:** PostgreSQL (Dữ liệu quan hệ), MongoDB (Dữ liệu phi quan hệ).

---
