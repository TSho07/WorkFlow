package myself.workflow.config;

import myself.workflow.models.jpa.RoleName;
import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(1)
public class DataInitializer implements CommandLineRunner {

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) throws Exception {
        if (!userRepository.existsByUsername("admin")) {
            User admin = User.builder()
                    .username("admin")
                    .password(passwordEncoder.encode("admin123"))
                    .email("admin@workflow.com")
                    .fullName("Quản trị viên hệ thống")
                    .role(RoleName.ROLE_ADMIN)
                    .build();
            userRepository.save(admin);
            System.out.println("Tài khoản Admin đã được tạo: admin / admin123");
        }

        if (!userRepository.existsByUsername("head")) {
            User head = User.builder()
                    .username("head")
                    .password(passwordEncoder.encode("head123"))
                    .email("head@workflow.com")
                    .fullName("Trưởng phòng")
                    .role(RoleName.ROLE_HEAD)
                    .build();
            userRepository.save(head);
            System.out.println("Tài khoản Head đã được tạo: head / head123");
        }

        if (!userRepository.existsByUsername("manager")) {
            User manager = User.builder()
                    .username("manager")
                    .password(passwordEncoder.encode("manager123"))
                    .email("manager@workflow.com")
                    .fullName("Quản lý dự án")
                    .role(RoleName.ROLE_MANAGER)
                    .build();
            userRepository.save(manager);
            System.out.println("Tài khoản Manager đã được tạo: manager / manager123");
        }

        if (!userRepository.existsByUsername("employee")) {
            User employee = User.builder()
                    .username("employee")
                    .password(passwordEncoder.encode("employee123"))
                    .email("employee@workflow.com")
                    .fullName("Nhân viên chính thức")
                    .role(RoleName.ROLE_EMPLOYEE)
                    .build();
            userRepository.save(employee);
            System.out.println("Tài khoản Employee đã được tạo: employee / employee123");
        }
    }
}
