package myself.workflow.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.core.annotation.Order;

@Component
@Order(1)
public class DatabaseRepairer implements CommandLineRunner {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) throws Exception {
        System.out.println("Đang kiểm tra và sửa lỗi ràng buộc database...");
        try {
            // Drop check constraint if it exists to allow new roles
            jdbcTemplate.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check");
            System.out.println("Đã gỡ bỏ ràng buộc users_role_check thành công.");

            // Migrate project statuses
            jdbcTemplate.execute("UPDATE projects SET status = 'ACTIVE' WHERE status = 'ĐANG HOẠT ĐỘNG'");
            jdbcTemplate.execute("UPDATE projects SET status = 'COMPLETED' WHERE status = 'HOÀN THÀNH'");
            jdbcTemplate.execute("UPDATE projects SET status = 'SUSPENDED' WHERE status = 'TẠM DỪNG'");
            jdbcTemplate.execute("UPDATE projects SET status = 'CANCELLED' WHERE status = 'HỦY BỎ'");

            // Migrate task statuses
            jdbcTemplate.execute("UPDATE tasks SET status = 'NEW' WHERE status = 'MỚI'");
            jdbcTemplate.execute("UPDATE tasks SET status = 'IN_PROGRESS' WHERE status = 'ĐANG THỰC HIỆN'");
            jdbcTemplate.execute("UPDATE tasks SET status = 'DONE' WHERE status = 'ĐÃ XONG'");
            jdbcTemplate.execute("UPDATE tasks SET status = 'CLOSED' WHERE status = 'ĐÃ ĐÓNG'");
            jdbcTemplate.execute("UPDATE tasks SET status = 'CANCELLED' WHERE status = 'HỦY BỎ'");
            jdbcTemplate.execute("UPDATE tasks SET progress = 0 WHERE progress IS NULL");
            System.out.println("Đã đồng bộ hóa dữ liệu trạng thái sang tiếng Anh và đặt progress mặc định thành công.");
        } catch (Exception e) {
            System.err.println("Lỗi khi sửa database: " + e.getMessage());
        }
    }
}
