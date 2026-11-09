package myself.workflow.controllers;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.User;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.services.ProjectService;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.security.UserDetailsImpl;
import myself.workflow.dto.MessageResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    @Autowired
    private ProjectService projectService;

    @Autowired
    private myself.workflow.services.UserService userService;

    private User getCurrentUserEntity() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof UserDetailsImpl) {
            UserDetailsImpl userDetails = (UserDetailsImpl) principal;
            return userService.getUserById(userDetails.getId());
        }
        return null;
    }

    @GetMapping("")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<Project> getAllProjects() {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) return List.of();
        
        return projectService.getAllProjects(currentUser);
    }

    @PostMapping("")
    @PreAuthorize("hasRole('HEAD')")
    public ResponseEntity<?> createProject(@RequestBody Project project) {
        User currentUser = getCurrentUserEntity();
        return projectService.createProject(project, currentUser);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('HEAD')")
    public ResponseEntity<?> updateProject(@PathVariable Long id, @RequestBody Project projectDetails) {
        User currentUser = getCurrentUserEntity();
        return projectService.updateProject(id, projectDetails, currentUser);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HEAD')")
    public ResponseEntity<?> deleteProject(@PathVariable Long id) {
        User currentUser = getCurrentUserEntity();
        return projectService.deleteProject(id, currentUser);
    }
    
    @GetMapping("/busy-users")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<Long> getBusyUsers() {
        return projectService.getBusyUsers();
    }

    @PostMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> addMember(@PathVariable Long id, @PathVariable Long userId) {
        User currentUser = getCurrentUserEntity();
        return projectService.addMember(id, userId, currentUser);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> removeMember(@PathVariable Long id, @PathVariable Long userId) {
        User currentUser = getCurrentUserEntity();
        return projectService.removeMember(id, userId, currentUser);
    }

    @GetMapping("/{id}/report")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> getProjectReport(@PathVariable Long id) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        return projectService.getProjectReport(id, currentUser);
    }
}
