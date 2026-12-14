package myself.workflow.controllers;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import myself.workflow.dto.AutoAssignPreviewRequest;
import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.security.UserDetailsImpl;
import myself.workflow.services.AutoAssignService;
import myself.workflow.services.TaskService;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    @Autowired
    private TaskService taskService;

    @Autowired
    private AutoAssignService autoAssignService;

    @Autowired
    private myself.workflow.services.CommentService commentService;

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
    public List<Task> getAllTasks() {
        return taskService.getAllTasks(getCurrentUserEntity());
    }

    @GetMapping("/project/{projectId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<Task> getTasksByProject(@PathVariable Long projectId) {
        return taskService.getTasksByProject(projectId, getCurrentUserEntity());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getTaskById(@PathVariable Long id) {
        return taskService.getTaskById(id, getCurrentUserEntity());
    }

    @PostMapping("/project/{projectId}")
    @PreAuthorize("hasAnyRole('MANAGER', 'HEAD')")
    public ResponseEntity<?> createTask(@PathVariable Long projectId, @RequestBody Task task) {
        return taskService.createTask(projectId, task, getCurrentUserEntity());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateTask(@PathVariable Long id, @RequestBody Task taskDetails) {
        return taskService.updateTask(id, taskDetails, getCurrentUserEntity());
    }

    @PatchMapping("/{id}/assign/{userId}")
    @PreAuthorize("hasAnyRole('MANAGER', 'HEAD')")
    public ResponseEntity<?> assignTask(@PathVariable Long id, @PathVariable Long userId) {
        return taskService.assignTask(id, userId, getCurrentUserEntity());
    }

    @PostMapping("/project/{projectId}/auto-assign/preview")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> previewAutoAssign(
            @PathVariable Long projectId,
            @RequestBody(required = false) AutoAssignPreviewRequest request) {
        return autoAssignService.previewAutoAssign(projectId, request, getCurrentUserEntity());
    }

    @PostMapping("/{id}/auto-assign")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> autoAssignTask(
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean includeManagers) {
        return autoAssignService.autoAssignTask(id, includeManagers, getCurrentUserEntity());
    }

    @PostMapping("/project/{projectId}/auto-assign-all")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> autoAssignAllInProject(
            @PathVariable Long projectId,
            @RequestParam(defaultValue = "false") boolean includeManagers) {
        return autoAssignService.autoAssignAllUnassignedInProject(projectId, includeManagers, getCurrentUserEntity());
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return taskService.updateStatus(id, body, getCurrentUserEntity());
    }

    @PatchMapping("/{id}/progress")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateProgress(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return taskService.updateProgress(id, body, getCurrentUserEntity());
    }

    @PostMapping("/{id}/reports")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> uploadReport(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return taskService.uploadReport(id, file, getCurrentUserEntity());
    }

    @GetMapping("/{id}/reports")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getReportsByTask(@PathVariable Long id) {
        return taskService.getReportsByTask(id, getCurrentUserEntity());
    }

    @GetMapping("/reports/{fileName}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> downloadReport(@PathVariable String fileName) {
        return taskService.downloadReport(fileName, getCurrentUserEntity());
    }



    @GetMapping("/{taskId}/comments")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getCommentsByTaskId(@PathVariable Long taskId) {
        return commentService.getCommentsByTaskId(taskId, getCurrentUserEntity());
    }

    @PostMapping("/{taskId}/comments")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> createComment(@PathVariable Long taskId, @RequestBody Map<String, String> body) {
        return commentService.createComment(taskId, body, getCurrentUserEntity());
    }

    @PutMapping("/comments/{commentId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateComment(@PathVariable String commentId, @RequestBody Map<String, String> body) {
        return commentService.updateComment(commentId, body, getCurrentUserEntity());
    }

    @DeleteMapping("/comments/{commentId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> deleteComment(@PathVariable String commentId) {
        return commentService.deleteComment(commentId, getCurrentUserEntity());
    }

    @GetMapping("/{taskId}/activities")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getActivitiesByTaskId(@PathVariable Long taskId) {
        return taskService.getActivitiesByTaskId(taskId, getCurrentUserEntity());
    }
}
