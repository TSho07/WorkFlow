package myself.workflow.config;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.User;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.repositories.jpa.ProjectRepository;
import myself.workflow.repositories.jpa.TaskRepository;
import myself.workflow.repositories.jpa.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import java.time.LocalDateTime;
import java.util.*;

//@Component
@Order(2)
public class DemoDataSeeder implements CommandLineRunner {

    @Autowired
    ProjectRepository projectRepository;

    @Autowired
    TaskRepository taskRepository;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) throws Exception {
        // Luôn dọn sạch database JPA cũ để gieo lại dữ liệu mẫu tuân thủ tuyệt đối ràng buộc mới
        System.out.println("Đang dọn dẹp dữ liệu cũ để gieo dữ liệu demo mới hợp lệ...");
        taskRepository.deleteAll();
        
        // Xóa liên kết thành viên trước khi xóa dự án
        List<Project> allOldProjects = projectRepository.findAll();
        for (Project p : allOldProjects) {
            p.getMembers().clear();
            projectRepository.save(p);
        }
        projectRepository.deleteAll();

        System.out.println("Đang bắt đầu gieo dữ liệu demo mới (50 dự án, mỗi dự án 100 task)...");

        // 1. Tạo 70 tài khoản Quản lý seed độc nhất và 15 Nhân viên seed
        List<User> managers = new ArrayList<>();
        List<User> employees = new ArrayList<>();

        for (int i = 1; i <= 70; i++) {
            String username = "manager" + i;
            User mgr = userRepository.findByUsername(username).orElse(null);
            if (mgr == null) {
                mgr = new User(
                    username,
                    passwordEncoder.encode("manager123"),
                    "Quản lý Demo " + i,
                    username + "@workflow.com",
                    RoleName.ROLE_MANAGER
                );
                mgr = userRepository.save(mgr);
            }
            managers.add(mgr);
        }
        System.out.println("Đã chuẩn bị 70 tài khoản quản lý seed.");

        for (int i = 1; i <= 70; i++) {
            String username = "employee" + i;
            User emp = userRepository.findByUsername(username).orElse(null);
            if (emp == null) {
                emp = new User(
                    username,
                    passwordEncoder.encode("employee123"),
                    "Nhân viên Demo " + i,
                    username + "@workflow.com",
                    RoleName.ROLE_EMPLOYEE
                );
                emp = userRepository.save(emp);
            }
            employees.add(emp);
        }
        System.out.println("Đã chuẩn bị 70 tài khoản nhân viên seed.");

        // Lấy Trưởng phòng làm người tạo dự án
        User head = userRepository.findByUsername("head").orElse(null);
        if (head == null) {
            head = new User(
                "head",
                passwordEncoder.encode("head123"),
                "Trưởng phòng",
                "head@workflow.com",
                RoleName.ROLE_HEAD
            );
            head = userRepository.save(head);
        }

        Random rand = new Random();
        List<Project> activeProjects = new ArrayList<>();

        // 2. Tạo 35 dự án ACTIVE
        for (int i = 1; i <= 35; i++) {
            Project proj = new Project();
            proj.setName("Dự án Nghiên cứu phát triển " + i);
            proj.setDescription("Mô tả chi tiết cho dự án nghiên cứu phát triển công nghệ mã số " + i);
            proj.setStatus("ACTIVE");
            proj.setCreatedBy(head);
            proj.setCreatedAt(LocalDateTime.now().minusDays(rand.nextInt(60) + 30));

            // Thêm Trưởng phòng vào members
            proj.getMembers().add(head);

            // Gán đúng 2 Quản lý độc nhất (không trùng lặp với dự án ACTIVE khác)
            // Dự án i (1-indexed) lấy manager ở vị trí 2*(i-1) và 2*(i-1)+1
            int mIndex1 = 2 * (i - 1);
            int mIndex2 = mIndex1 + 1;
            if (mIndex2 < managers.size()) {
                proj.getMembers().add(managers.get(mIndex1));
                proj.getMembers().add(managers.get(mIndex2));
            }

            // Gán đúng 2 Nhân viên độc nhất (không trùng lặp với dự án ACTIVE khác)
            // Dự án i (1-indexed) lấy employee ở vị trí 2*(i-1) và 2*(i-1)+1
            int eIndex1 = 2 * (i - 1);
            int eIndex2 = eIndex1 + 1;
            if (eIndex2 < employees.size()) {
                proj.getMembers().add(employees.get(eIndex1));
                proj.getMembers().add(employees.get(eIndex2));
            }

            proj = projectRepository.save(proj);
            activeProjects.add(proj);
        }
        System.out.println("Đã gieo thành công 35 dự án ACTIVE (mỗi dự án có đúng 2 Quản lý độc nhất).");

        // 3. Tạo 15 dự án còn lại với các trạng thái khác nhau (COMPLETED, SUSPENDED, CANCELLED)
        String[] otherStatuses = {"COMPLETED", "SUSPENDED", "CANCELLED"};
        for (int i = 1; i <= 15; i++) {
            Project proj = new Project();
            String status = otherStatuses[rand.nextInt(otherStatuses.length)];
            proj.setName("Dự án Thử nghiệm lâm sàng " + i);
            proj.setDescription("Dự án thử nghiệm sản phẩm phiên bản thử nghiệm " + i + " trạng thái " + status);
            proj.setStatus(status);
            proj.setCreatedBy(head);
            proj.setCreatedAt(LocalDateTime.now().minusDays(rand.nextInt(90) + 60));

            if ("CANCELLED".equals(status) || "SUSPENDED".equals(status)) {
                proj.setReason("Lý do tạm dừng hoặc hủy bỏ dự án do thay đổi định hướng nghiên cứu phát triển.");
            }

            proj.getMembers().add(head);

            // Gán ngẫu nhiên thành viên cho các dự án không hoạt động
            int numMgr = rand.nextInt(2) + 1;
            for (int k = 0; k < numMgr; k++) {
                proj.getMembers().add(managers.get(rand.nextInt(managers.size())));
            }
            int numEmp = rand.nextInt(3) + 1;
            for (int k = 0; k < numEmp; k++) {
                proj.getMembers().add(employees.get(rand.nextInt(employees.size())));
            }

            projectRepository.save(proj);
        }
        System.out.println("Đã gieo thành công 15 dự án ở các trạng thái khác.");

        // 4. Tạo 100 task cho mỗi dự án
        List<Project> allProjects = projectRepository.findAll();
        String[] taskStatuses = {"NEW", "IN_PROGRESS", "DONE", "CLOSED", "CANCELLED"};

        for (Project proj : allProjects) {
            List<User> projMembers = new ArrayList<>(proj.getMembers());
            projMembers.removeIf(u -> u.getRole() == RoleName.ROLE_ADMIN);

            List<Task> newTasks = new ArrayList<>();
            for (int j = 1; j <= 100; j++) {
                Task t = new Task();
                t.setTitle("Task " + j + " - " + proj.getName());
                t.setDescription("Chi tiết mô tả công việc của task số " + j + " thuộc dự án " + proj.getName());
                
                String status = taskStatuses[rand.nextInt(taskStatuses.length)];
                t.setStatus(status);

                if ("CLOSED".equals(status) || "DONE".equals(status)) {
                    t.setProgress(100);
                } else {
                    t.setProgress(rand.nextInt(10) * 10);
                }

                t.setProject(proj);
                t.setReporter(proj.getCreatedBy() != null ? proj.getCreatedBy() : head);
                t.setCreatedAt(proj.getCreatedAt().plusDays(rand.nextInt(15)));

                if (!projMembers.isEmpty()) {
                    t.setAssignee(projMembers.get(rand.nextInt(projMembers.size())));
                }

                newTasks.add(t);
            }
            taskRepository.saveAll(newTasks);
            System.out.println("Đã thêm 100 task cho dự án: " + proj.getName());
        }

        System.out.println("Đã hoàn thành việc gieo dữ liệu demo hợp lệ mới thành công!");
    }
}
