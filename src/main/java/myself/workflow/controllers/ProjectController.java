package myself.workflow.controllers;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.User;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.repositories.jpa.ProjectRepository;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.security.UserDetailsImpl;
import myself.workflow.dto.MessageResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    @Autowired
    ProjectRepository projectRepository;

    @Autowired
    UserRepository userRepository;

    @Autowired
    myself.workflow.repositories.jpa.TaskRepository taskRepository;

    private User getCurrentUserEntity() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof UserDetailsImpl) {
            UserDetailsImpl userDetails = (UserDetailsImpl) principal;
            return userRepository.findById(userDetails.getId()).orElse(null);
        }
        return null;
    }

    @GetMapping("")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<Project> getAllProjects() {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) return List.of();
        
        if (currentUser.getRole() == RoleName.ROLE_HEAD) {
            return projectRepository.findAll();
        } else if (currentUser.getRole() == RoleName.ROLE_MANAGER) {
            return projectRepository.findByCreatedByIdOrMembersContaining(currentUser.getId(), currentUser);
        } else {
            return projectRepository.findByMembersContaining(currentUser);
        }
    }

    @PostMapping("")
    @PreAuthorize("hasRole('HEAD')") // CHỈ TRƯỞNG PHÒNG MỚI ĐƯỢC TẠO DỰ ÁN
    public ResponseEntity<?> createProject(@RequestBody Project project) {
        User currentUser = getCurrentUserEntity();
        
        if (project.getStatus() == null || project.getStatus().isEmpty()) {
            project.setStatus("ACTIVE");
        }

        project.setCreatedBy(currentUser);
        project.setCreatedAt(LocalDateTime.now());
        
        // TỰ ĐỘNG THÊM NGƯỜI TẠO VÀO DANH SÁCH THÀNH VIÊN
        project.getMembers().add(currentUser);
        
        Project savedProject = projectRepository.save(project);
        return ResponseEntity.ok(savedProject);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('HEAD')")
    public ResponseEntity<?> updateProject(@PathVariable Long id, @RequestBody Project projectDetails) {
        User currentUser = getCurrentUserEntity();
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            
            // CHỈ TRƯỞNG PHÒNG mới được quyền sửa
            if (!isHead) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Only the Head of Department has permission to edit the project!"));
            }

            // KIỂM TRA RÀNG BUỘC KHI ĐỔI TRẠNG THÁI SANG ĐANG HOẠT ĐỘNG
            if (!"ACTIVE".equals(project.getStatus()) && "ACTIVE".equals(projectDetails.getStatus())) {
                for (User member : project.getMembers()) {
                    // Cả quản lý và nhân viên đều bị giới hạn 1 dự án đang hoạt động
                    if (member.getRole() != RoleName.ROLE_MANAGER && member.getRole() != RoleName.ROLE_EMPLOYEE) continue;
                    
                    boolean alreadyInAnotherActiveProject = projectRepository.existsByStatusAndMembersContainingAndIdNot("ACTIVE", member, id);
                    
                    if (alreadyInAnotherActiveProject) {
                        String roleName = member.getRole() == RoleName.ROLE_MANAGER ? "Manager" : "Employee";
                        return ResponseEntity.badRequest().body(new MessageResponse("Error: " + roleName + " " + member.getFullName() + " is already participating in another active project!"));
                    }
                }
            }

            project.setName(projectDetails.getName());
            project.setDescription(projectDetails.getDescription());
            project.setStatus(projectDetails.getStatus());
            project.setReason(projectDetails.getReason());

            // Nếu quay lại trạng thái ĐANG HOẠT ĐỘNG, xóa lý do cũ
            if ("ACTIVE".equals(project.getStatus())) {
                project.setReason(null);
            }

            return ResponseEntity.ok(projectRepository.save(project));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HEAD')")
    public ResponseEntity<?> deleteProject(@PathVariable Long id) {
        User currentUser = getCurrentUserEntity();
        return projectRepository.findById(id).map(project -> {
            // Chỉ Trưởng phòng mới được xóa (hoặc người tạo nếu người tạo là Head)
            if (currentUser.getRole() != RoleName.ROLE_HEAD) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Only the Head of Department has permission to delete the project!"));
            }

            projectRepository.delete(project);
            return ResponseEntity.ok().build();
        }).orElse(ResponseEntity.notFound().build());
    }
    
    @GetMapping("/busy-users")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<Long> getBusyUsers() {
        return projectRepository.findUserIdsInActiveProjects();
    }

    @PostMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> addMember(@PathVariable Long id, @PathVariable Long userId) {
        User currentUser = getCurrentUserEntity();
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManagerMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()) && m.getRole() == RoleName.ROLE_MANAGER);

            if (!isHead && !isManagerMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to manage members!"));
            }

            if ("COMPLETED".equals(project.getStatus())) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: Cannot add members because the project has been COMPLETED!"));
            }

            return userRepository.findById(userId).map(userToAdd -> {
                // RÀNG BUỘC 1: Không được add Admin vào dự án
                if (userToAdd.getRole() == RoleName.ROLE_ADMIN) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Cannot add Administrator to the project!"));
                }

                // RÀNG BUỘC MỚI: Manager chỉ được thêm Employee
                if (currentUser.getRole() == RoleName.ROLE_MANAGER && userToAdd.getRole() != RoleName.ROLE_EMPLOYEE) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: Managers are only allowed to add Employees to the project!"));
                }

                // KIỂM TRA RÀNG BUỘC 2: Cả quản lý và nhân viên đều bị giới hạn 1 dự án đang hoạt động
                if ("ACTIVE".equals(project.getStatus()) && (userToAdd.getRole() == RoleName.ROLE_MANAGER || userToAdd.getRole() == RoleName.ROLE_EMPLOYEE)) {
                    boolean alreadyInOtherActiveProject = projectRepository.existsByStatusAndMembersContainingAndIdNot("ACTIVE", userToAdd, id);
                    if (alreadyInOtherActiveProject) {
                        String roleName = userToAdd.getRole() == RoleName.ROLE_MANAGER ? "Manager" : "Employee";
                        return ResponseEntity.badRequest().body(new MessageResponse("Error: " + roleName + " " + userToAdd.getFullName() + " has already participated in another active project!"));
                    }
                }

                project.getMembers().add(userToAdd);
                projectRepository.save(project);
                return ResponseEntity.ok(new MessageResponse("Member added to project successfully!"));
            }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: User not found!")));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }

    @DeleteMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> removeMember(@PathVariable Long id, @PathVariable Long userId) {
        User currentUser = getCurrentUserEntity();
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManagerMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()) && m.getRole() == RoleName.ROLE_MANAGER);

            if (!isHead && !isManagerMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to remove members!"));
            }

            if ("COMPLETED".equals(project.getStatus())) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: Cannot remove members because the project has been COMPLETED!"));
            }

            return userRepository.findById(userId).map(userToRemove -> {
                // RÀNG BUỘC MỚI: Manager chỉ được xóa Employee
                if (currentUser.getRole() == RoleName.ROLE_MANAGER && userToRemove.getRole() != RoleName.ROLE_EMPLOYEE) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: Managers are only allowed to remove Employees from the project!"));
                }

                project.getMembers().remove(userToRemove);
                projectRepository.save(project);
                return ResponseEntity.ok(new MessageResponse("Member removed from project successfully!"));
            }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: User not found!")));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }

    @GetMapping("/{id}/report")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> getProjectReport(@PathVariable Long id) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
            
            if (!isHead && !isMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to view this project report!"));
            }

            List<myself.workflow.models.jpa.Task> tasks = taskRepository.findByProjectId(project.getId());
            
            long totalTasks = tasks.size();
            long newTasks = tasks.stream().filter(t -> "NEW".equals(t.getStatus())).count();
            long inProgressTasks = tasks.stream().filter(t -> "IN_PROGRESS".equals(t.getStatus())).count();
            long closedTasks = tasks.stream().filter(t -> "CLOSED".equals(t.getStatus())).count();
            long cancelledTasks = tasks.stream().filter(t -> "CANCELLED".equals(t.getStatus())).count();
            
            double averageProgress = 0.0;
            if (totalTasks > 0) {
                double totalProgress = tasks.stream().mapToDouble(myself.workflow.models.jpa.Task::getProgress).sum();
                averageProgress = totalProgress / totalTasks;
            }

            List<java.util.Map<String, Object>> memberStats = new java.util.ArrayList<>();
            for (User member : project.getMembers()) {
                if (member.getRole() == RoleName.ROLE_EMPLOYEE) {
                    List<myself.workflow.models.jpa.Task> memberTasks = tasks.stream()
                            .filter(t -> t.getAssignee() != null && t.getAssignee().getId().equals(member.getId()))
                            .toList();
                    long mTotal = memberTasks.size();
                    long mClosed = memberTasks.stream().filter(t -> "CLOSED".equals(t.getStatus())).count();
                    double mProgress = 0.0;
                    if (mTotal > 0) {
                        mProgress = memberTasks.stream().mapToDouble(myself.workflow.models.jpa.Task::getProgress).sum() / mTotal;
                    }
                    
                    java.util.Map<String, Object> stat = new java.util.HashMap<>();
                    stat.put("memberId", member.getId());
                    stat.put("fullName", member.getFullName());
                    stat.put("username", member.getUsername());
                    stat.put("totalTasks", mTotal);
                    stat.put("closedTasks", mClosed);
                    stat.put("averageProgress", mProgress);
                    
                    memberStats.add(stat);
                }
            }

            java.util.Map<String, Object> report = new java.util.HashMap<>();
            report.put("projectId", project.getId());
            report.put("projectName", project.getName());
            report.put("description", project.getDescription());
            report.put("status", project.getStatus());
            report.put("reason", project.getReason());
            report.put("totalTasks", totalTasks);
            report.put("newTasks", newTasks);
            report.put("inProgressTasks", inProgressTasks);
            report.put("closedTasks", closedTasks);
            report.put("cancelledTasks", cancelledTasks);
            report.put("averageProgress", averageProgress);
            report.put("memberStats", memberStats);
            
            return ResponseEntity.ok(report);
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }
}
