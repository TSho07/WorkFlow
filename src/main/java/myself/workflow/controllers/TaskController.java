package myself.workflow.controllers;

import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.User;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.repositories.jpa.TaskRepository;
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
@RequestMapping("/api/tasks")
public class TaskController {

    @Autowired
    TaskRepository taskRepository;

    @Autowired
    ProjectRepository projectRepository;

    @Autowired
    UserRepository userRepository;

    @Autowired
    myself.workflow.repositories.mongo.AttachmentRepository attachmentRepository;

    @Autowired
    myself.workflow.repositories.mongo.CommentRepository commentRepository;

    @Autowired
    myself.workflow.repositories.mongo.ActivityLogRepository activityLogRepository;

    @Autowired
    private myself.workflow.services.StorageService storageService;

    @Autowired
    private myself.workflow.repositories.mongo.NotificationRepository notificationRepository;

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
    public List<Task> getAllTasks() {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) return List.of();
        
        if (currentUser.getRole() == RoleName.ROLE_EMPLOYEE) {
            List<Project> myProjects = projectRepository.findByMembersContaining(currentUser);
            return taskRepository.findAll().stream()
                    .filter(task -> myProjects.contains(task.getProject()))
                    .toList();
        }
        
        if (currentUser.getRole() == RoleName.ROLE_HEAD) {
            return taskRepository.findAll();
        } else {
            // Lấy các dự án mà user tham gia
            List<Project> myProjects = projectRepository.findByMembersContaining(currentUser);
            // Thêm các dự án do user tạo (nếu là manager)
            if (currentUser.getRole() == RoleName.ROLE_MANAGER) {
                List<Project> createdProjects = projectRepository.findByCreatedByIdOrMembersContaining(currentUser.getId(), currentUser);
                for (Project p : createdProjects) {
                    if (!myProjects.contains(p)) myProjects.add(p);
                }
            }
            
            // Lấy tất cả task thuộc các dự án đó
            return taskRepository.findAll().stream()
                    .filter(task -> myProjects.contains(task.getProject()))
                    .toList();
        }
    }

    @GetMapping("/project/{projectId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<Task> getTasksByProject(@PathVariable Long projectId) {
        User currentUser = getCurrentUserEntity();
        if (currentUser != null && currentUser.getRole() == RoleName.ROLE_EMPLOYEE) {
            return taskRepository.findByProjectId(projectId).stream()
                    .filter(task -> task.getAssignee() != null && task.getAssignee().getId().equals(currentUser.getId()))
                    .toList();
        }
        return taskRepository.findByProjectId(projectId);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getTaskById(@PathVariable Long id) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        return taskRepository.findById(id).map(task -> {
            if (currentUser.getRole() == RoleName.ROLE_EMPLOYEE) {
                boolean isAssignee = task.getAssignee() != null && task.getAssignee().getId().equals(currentUser.getId());
                if (!isAssignee) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to view this task!"));
                }
            } else if (currentUser.getRole() == RoleName.ROLE_MANAGER) {
                boolean isMember = task.getProject() != null && task.getProject().getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
                if (!isMember) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to view this task!"));
                }
            }
            return ResponseEntity.ok(task);
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!")));
    }

    @PostMapping("/project/{projectId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> createTask(@PathVariable Long projectId, @RequestBody Task task) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        return projectRepository.findById(projectId).map(project -> {
            // Kiểm tra quyền: Phải là member của dự án và là Head/Manager
            boolean isMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
            if (currentUser.getRole() != RoleName.ROLE_HEAD && !isMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to create tasks for this project!"));
            }

            task.setProject(project);
            task.setReporter(currentUser);
            task.setCreatedAt(LocalDateTime.now());
            
            // Xử lý giao việc ngay khi tạo
            if (task.getAssignee() != null && task.getAssignee().getId() != null) {
                User assignee = userRepository.findById(task.getAssignee().getId())
                        .orElse(null);
                if (assignee != null) {
                    // Kiểm tra xem người được giao có thuộc project không
                    if (project.getMembers().contains(assignee)) {
                        if (assignee.getRole() != RoleName.ROLE_EMPLOYEE && assignee.getRole() != RoleName.ROLE_MANAGER && assignee.getRole() != RoleName.ROLE_HEAD) {
                            return ResponseEntity.badRequest().body(new MessageResponse("Error: Assignment is only allowed for Head, Managers or Employees!"));
                        }
                        task.setAssignee(assignee);
                        task.setStatus("IN_PROGRESS");
                    } else {
                        return ResponseEntity.badRequest().body(new MessageResponse("Error: Assignee must be a member of the project!"));
                    }
                }
            } else if (task.getStatus() == null) {
                task.setStatus("NEW");
            }
            
            Task savedTask = taskRepository.save(task);
            logActivity(savedTask.getId(), "đã tạo công việc này", currentUser.getId());
            if (savedTask.getAssignee() != null) {
                logActivity(savedTask.getId(), "đã phân công công việc cho " + savedTask.getAssignee().getFullName(), currentUser.getId());
                // Gửi thông báo cho người được giao việc ngay khi tạo task
                createNotification(
                    savedTask.getAssignee().getId(),
                    "TASK_ASSIGNED",
                    "Bạn được giao công việc mới",
                    currentUser.getFullName() + " đã giao công việc \"" + savedTask.getTitle() + "\" cho bạn.",
                    savedTask
                );
            }
            return ResponseEntity.ok(savedTask);
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateTask(@PathVariable Long id, @RequestBody Task taskDetails) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        return taskRepository.findById(id).map(task -> {
            // Kiểm tra quyền sửa: Reporter, Manager, Head hoặc Employee được gán việc
            boolean isReporter = task.getReporter() != null && task.getReporter().getId().equals(currentUser.getId());
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManagerOfProject = task.getProject() != null && currentUser.getRole() == RoleName.ROLE_MANAGER 
                    && (task.getProject().getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()))
                        || (task.getProject().getCreatedBy() != null && task.getProject().getCreatedBy().getId().equals(currentUser.getId())));
            boolean isAssignedEmployee = task.getAssignee() != null && task.getAssignee().getId().equals(currentUser.getId());
            boolean isEmployeeMember = task.getProject() != null && currentUser.getRole() == RoleName.ROLE_EMPLOYEE
                    && task.getProject().getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
            
            if (!isReporter && !isHead && !isManagerOfProject && !isAssignedEmployee && !isEmployeeMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to edit this task!"));
            }

            // So sánh thay đổi để ghi log
            boolean infoChanged = false;
            if (!task.getTitle().equals(taskDetails.getTitle()) || 
                (task.getDescription() != null && !task.getDescription().equals(taskDetails.getDescription())) ||
                (task.getDescription() == null && taskDetails.getDescription() != null)) {
                infoChanged = true;
            }

            boolean statusChanged = false;
            String oldStatus = task.getStatus();
            String newStatus = taskDetails.getStatus();
            if (newStatus != null && !newStatus.equals(oldStatus)) {
                statusChanged = true;
            }

            boolean assigneeChanged = false;
            User oldAssignee = task.getAssignee();
            User newAssignee = null;
            if (taskDetails.getAssignee() != null && taskDetails.getAssignee().getId() != null) {
                newAssignee = userRepository.findById(taskDetails.getAssignee().getId()).orElse(null);
            }

            if ((oldAssignee == null && newAssignee != null) || 
                (oldAssignee != null && newAssignee == null) ||
                (oldAssignee != null && newAssignee != null && !oldAssignee.getId().equals(newAssignee.getId()))) {
                assigneeChanged = true;
            }

            task.setTitle(taskDetails.getTitle());
            task.setDescription(taskDetails.getDescription());
            
            if (newStatus != null) {
                task.setStatus(newStatus);
                if ("CLOSED".equals(newStatus)) {
                    task.setProgress(100);
                }
            }
            
            if (newAssignee != null) {
                if (!task.getProject().getMembers().contains(newAssignee)) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Assignee must be a member of the project!"));
                }
                if (newAssignee.getRole() != RoleName.ROLE_EMPLOYEE && newAssignee.getRole() != RoleName.ROLE_MANAGER && newAssignee.getRole() != RoleName.ROLE_HEAD) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Assignment is only allowed for Head, Managers or Employees!"));
                }
                task.setAssignee(newAssignee);
                if ("NEW".equals(task.getStatus())) {
                    task.setStatus("IN_PROGRESS");
                }
            } else {
                task.setAssignee(null);
            }
            
            Task savedTask = taskRepository.save(task);

            if (infoChanged) {
                logActivity(savedTask.getId(), "đã chỉnh sửa thông tin công việc", currentUser.getId());
            }
            if (statusChanged) {
                logActivity(savedTask.getId(), "đã thay đổi trạng thái thành " + newStatus, currentUser.getId());
            }
            if (assigneeChanged) {
                String oldName = oldAssignee != null ? oldAssignee.getFullName() : "Chưa giao";
                String newName = newAssignee != null ? newAssignee.getFullName() : "Chưa giao";
                logActivity(savedTask.getId(), "đã thay đổi phân công từ " + oldName + " sang " + newName, currentUser.getId());
                // Gửi thông báo cho người được giao việc mới
                if (newAssignee != null) {
                    createNotification(
                        newAssignee.getId(),
                        "TASK_ASSIGNED",
                        "Bạn được giao công việc mới",
                        currentUser.getFullName() + " đã giao công việc \"" + savedTask.getTitle() + "\" cho bạn.",
                        savedTask
                    );
                }
            }

            return ResponseEntity.ok(savedTask);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/assign/{userId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> assignTask(@PathVariable Long id, @PathVariable Long userId) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        return taskRepository.findById(id).map(task -> {
            return userRepository.findById(userId).map(assignee -> {
                // Kiểm tra xem assignee có thuộc project không
                boolean isMember = task.getProject().getMembers().contains(assignee);
                if (!isMember) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Assignee must be a member of the project!"));
                }

                if (assignee.getRole() != RoleName.ROLE_EMPLOYEE && assignee.getRole() != RoleName.ROLE_MANAGER && assignee.getRole() != RoleName.ROLE_HEAD) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Assignment is only allowed for Head, Managers or Employees!"));
                }

                User oldAssignee = task.getAssignee();
                task.setAssignee(assignee);
                if ("NEW".equals(task.getStatus())) {
                    task.setStatus("IN_PROGRESS");
                }
                
                taskRepository.save(task);
                
                String oldName = oldAssignee != null ? oldAssignee.getFullName() : "Chưa giao";
                logActivity(task.getId(), "đã thay đổi phân công từ " + oldName + " sang " + assignee.getFullName(), currentUser.getId());

                // Gửi thông báo cho người được giao việc
                createNotification(
                    assignee.getId(),
                    "TASK_ASSIGNED",
                    "Bạn được giao công việc mới",
                    currentUser.getFullName() + " đã giao công việc \"" + task.getTitle() + "\" cho bạn.",
                    task
                );
                
                return ResponseEntity.ok(new MessageResponse("Task assigned successfully!"));
            }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: User not found!")));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!")));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        String status = body.get("status");
        if (status == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Missing updated status!"));
        }
        return taskRepository.findById(id).map(task -> {
            // Logic phân quyền đổi trạng thái
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManager = currentUser.getRole() == RoleName.ROLE_MANAGER;
            boolean isAssignee = task.getAssignee() != null && task.getAssignee().getId().equals(currentUser.getId());
            
            // Employee chỉ được đổi sang IN_PROGRESS
            if (currentUser.getRole() == RoleName.ROLE_EMPLOYEE) {
                if (!isAssignee) return ResponseEntity.status(403).body(new MessageResponse("Error: You are not assigned to this task!"));
                if (!"IN_PROGRESS".equals(status)) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Employees can only update task status to IN_PROGRESS!"));
                }
            }
            
            // Manager/Head được ĐÓNG hoặc HỦY
            if ("CLOSED".equals(status) || "CANCELLED".equals(status)) {
                if (!isHead && !isManager) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: Only Managers can Close or Cancel tasks!"));
                }
            }

            task.setStatus(status);
            if ("CLOSED".equals(status)) {
                task.setProgress(100);
            }
            taskRepository.save(task);
            return ResponseEntity.ok(new MessageResponse("Task status updated successfully!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!")));
    }

    @PatchMapping("/{id}/progress")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateProgress(@PathVariable Long id, @RequestBody java.util.Map<String, Object> body) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        Object progressObj = body.get("progress");
        if (progressObj == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Missing updated progress!"));
        }
        
        int progress;
        try {
            if (progressObj instanceof Number) {
                progress = ((Number) progressObj).intValue();
            } else {
                progress = Integer.parseInt(progressObj.toString());
            }
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Progress must be a valid integer!"));
        }

        if (progress < 0 || progress > 100) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Progress must be between 0 and 100!"));
        }

        return taskRepository.findById(id).map(task -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManager = currentUser.getRole() == RoleName.ROLE_MANAGER;
            boolean isEmployee = currentUser.getRole() == RoleName.ROLE_EMPLOYEE;

            if (isEmployee) {
                boolean isAssignee = task.getAssignee() != null && task.getAssignee().getId().equals(currentUser.getId());
                boolean isProjectMember = task.getProject() != null && task.getProject().getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
                if (!isAssignee && !isProjectMember) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: Only the assigned Employee or project members can update progress for this task!"));
                }
            } else if (isManager) {
                boolean isMemberOrCreator = task.getProject() != null 
                        && (task.getProject().getMembers().contains(currentUser)
                            || (task.getProject().getCreatedBy() != null && task.getProject().getCreatedBy().getId().equals(currentUser.getId())));
                if (!isMemberOrCreator) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: You are not a member or creator of this project!"));
                }
            } else if (!isHead) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Unauthorized!"));
            }

            task.setProgress(progress);
            taskRepository.save(task);

            // Nếu tiến độ đạt 100%, thông báo cho các manager trong project
            if (progress == 100 && task.getProject() != null) {
                task.getProject().getMembers().stream()
                    .filter(m -> m.getRole() == RoleName.ROLE_MANAGER || m.getRole() == RoleName.ROLE_HEAD)
                    .filter(m -> !m.getId().equals(currentUser.getId()))
                    .forEach(manager -> createNotification(
                        manager.getId(),
                        "PROGRESS_UPDATED",
                        "Công việc đã hoàn thành 100%",
                        currentUser.getFullName() + " đã hoàn thành 100% công việc \"" + task.getTitle() + "\".",
                        task
                    ));
            }

            return ResponseEntity.ok(new MessageResponse("Task progress updated successfully!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!")));
    }

    @PostMapping("/{id}/report")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> uploadReport(@PathVariable Long id, @RequestParam("file") org.springframework.web.multipart.MultipartFile file) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập hoặc không hợp lệ!"));
        }
        java.util.Optional<myself.workflow.models.jpa.Task> taskOpt = taskRepository.findById(id);
        if (taskOpt.isEmpty()) {
            return ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!"));
        }
        
        myself.workflow.models.jpa.Task task = taskOpt.get();
        
        boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
        boolean isManager = currentUser.getRole() == RoleName.ROLE_MANAGER;
        boolean isEmployee = currentUser.getRole() == RoleName.ROLE_EMPLOYEE;
        
        if (isEmployee) {
            boolean isMember = task.getProject() != null && task.getProject().getMembers().contains(currentUser);
            if (!isMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You are not a member of this project!"));
            }
        } else if (isManager) {
            boolean isMemberOrCreator = task.getProject() != null 
                    && (task.getProject().getMembers().contains(currentUser)
                        || (task.getProject().getCreatedBy() != null && task.getProject().getCreatedBy().getId().equals(currentUser.getId())));
            if (!isMemberOrCreator) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You are not a member or creator of this project!"));
            }
        } else if (!isHead) {
            return ResponseEntity.status(403).body(new MessageResponse("Error: Unauthorized!"));
        }
        
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: File is empty!"));
        }

        try {
            String fileName = System.currentTimeMillis() + "_" + file.getOriginalFilename();
            // Tải file lên thư mục "reports" của S3/MinIO
            storageService.uploadFile("reports", fileName, file);
            
            myself.workflow.models.mongo.Attachment attachment = new myself.workflow.models.mongo.Attachment();
            attachment.setTaskId(task.getId());
            attachment.setUploaderId(currentUser.getId());
            attachment.setFileName(file.getOriginalFilename());
            attachment.setFileUrl("/api/tasks/report/download/" + fileName);
            attachment.setUploadedAt(LocalDateTime.now());
            
            attachmentRepository.save(attachment);
            logActivity(task.getId(), "đã nộp báo cáo " + file.getOriginalFilename(), currentUser.getId());

            // Thông báo cho các manager trong project
            if (task.getProject() != null) {
                task.getProject().getMembers().stream()
                    .filter(m -> m.getRole() == RoleName.ROLE_MANAGER || m.getRole() == RoleName.ROLE_HEAD)
                    .filter(m -> !m.getId().equals(currentUser.getId()))
                    .forEach(manager -> createNotification(
                        manager.getId(),
                        "REPORT_UPLOADED",
                        "Báo cáo mới được nộp",
                        currentUser.getFullName() + " đã nộp báo cáo \"" + file.getOriginalFilename() + "\" cho công việc \"" + task.getTitle() + "\".",
                        task
                    ));
            }

            return ResponseEntity.ok(attachment);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(new MessageResponse("Error uploading file: " + e.getMessage()));
        }
    }

    @GetMapping("/{id}/reports")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getReportsByTask(@PathVariable Long id) {
        java.util.Optional<myself.workflow.models.jpa.Task> taskOpt = taskRepository.findById(id);
        if (taskOpt.isEmpty()) {
            return ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!"));
        }
        List<myself.workflow.models.mongo.Attachment> attachments = attachmentRepository.findByTaskId(id);
        return ResponseEntity.ok(attachments);
    }

    @GetMapping("/report/download/{fileName}")
    public ResponseEntity<?> downloadReport(@PathVariable String fileName) {
        try {
            byte[] fileData = storageService.downloadFile("reports/" + fileName);
            org.springframework.core.io.ByteArrayResource resource = new org.springframework.core.io.ByteArrayResource(fileData);
            
            String originalFileName = fileName;
            int underscoreIndex = fileName.indexOf("_");
            if (underscoreIndex != -1) {
                originalFileName = fileName.substring(underscoreIndex + 1);
            }

            return ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + originalFileName + "\"")
                    .header(org.springframework.http.HttpHeaders.CONTENT_TYPE, org.springframework.http.MediaType.APPLICATION_OCTET_STREAM_VALUE)
                    .body(resource);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(new MessageResponse("Error downloading file: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER')")
    public ResponseEntity<?> deleteTask(@PathVariable Long id) {
        return ResponseEntity.badRequest().body(new MessageResponse("Error: Deleting tasks is not allowed. Tasks can only be closed or cancelled!"));
    }

    @GetMapping("/{taskId}/comments")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getCommentsByTaskId(@PathVariable Long taskId) {
        List<myself.workflow.models.mongo.Comment> comments = commentRepository.findByTaskId(taskId);
        List<myself.workflow.dto.CommentResponse> responseList = comments.stream().map(comment -> {
            String fullName = userRepository.findById(comment.getUserId())
                    .map(User::getFullName)
                    .orElse("Unknown User");
            return new myself.workflow.dto.CommentResponse(
                    comment.getId(),
                    comment.getTaskId(),
                    comment.getUserId(),
                    fullName,
                    comment.getContent(),
                    comment.getCreatedAt()
            );
        }).toList();
        return ResponseEntity.ok(responseList);
    }

    @PostMapping("/{taskId}/comments")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> createComment(@PathVariable Long taskId, @RequestBody java.util.Map<String, String> body) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập!"));
        }
        String content = body.get("content");
        if (content == null || content.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Comment content cannot be empty!"));
        }
        
        if (!taskRepository.existsById(taskId)) {
            return ResponseEntity.status(404).body(new MessageResponse("Error: Task not found!"));
        }
        
        myself.workflow.models.mongo.Comment comment = new myself.workflow.models.mongo.Comment();
        comment.setTaskId(taskId);
        comment.setUserId(currentUser.getId());
        comment.setContent(content);
        comment.setCreatedAt(LocalDateTime.now());
        
        myself.workflow.models.mongo.Comment savedComment = commentRepository.save(comment);

        // Thông báo cho người được giao công việc (nếu khác người bình luận)
        taskRepository.findById(taskId).ifPresent(task -> {
            if (task.getAssignee() != null && !task.getAssignee().getId().equals(currentUser.getId())) {
                createNotification(
                    task.getAssignee().getId(),
                    "COMMENT_ADDED",
                    "Bình luận mới trên công việc của bạn",
                    currentUser.getFullName() + " đã bình luận: \"" + (content.length() > 60 ? content.substring(0, 60) + "..." : content) + "\" trên công việc \"" + task.getTitle() + "\".",
                    task
                );
            }
        });

        myself.workflow.dto.CommentResponse response = new myself.workflow.dto.CommentResponse(
                savedComment.getId(),
                savedComment.getTaskId(),
                savedComment.getUserId(),
                currentUser.getFullName(),
                savedComment.getContent(),
                savedComment.getCreatedAt()
        );
        return ResponseEntity.ok(response);
    }

    @PutMapping("/comments/{commentId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> updateComment(@PathVariable String commentId, @RequestBody java.util.Map<String, String> body) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập!"));
        }
        String content = body.get("content");
        if (content == null || content.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Comment content cannot be empty!"));
        }
        
        return commentRepository.findById(commentId).map(comment -> {
            if (!comment.getUserId().equals(currentUser.getId())) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to edit this comment!"));
            }
            comment.setContent(content);
            comment.setCreatedAt(LocalDateTime.now());
            
            myself.workflow.models.mongo.Comment savedComment = commentRepository.save(comment);
            
            myself.workflow.dto.CommentResponse response = new myself.workflow.dto.CommentResponse(
                    savedComment.getId(),
                    savedComment.getTaskId(),
                    savedComment.getUserId(),
                    currentUser.getFullName(),
                    savedComment.getContent(),
                    savedComment.getCreatedAt()
            );
            return ResponseEntity.ok(response);
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Comment not found!")));
    }

    @DeleteMapping("/comments/{commentId}")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> deleteComment(@PathVariable String commentId) {
        User currentUser = getCurrentUserEntity();
        if (currentUser == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Lỗi: Người dùng chưa đăng nhập!"));
        }
        
        return commentRepository.findById(commentId).map(comment -> {
            boolean isCreator = comment.getUserId().equals(currentUser.getId());
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            
            boolean isManagerOfProject = false;
            if (currentUser.getRole() == RoleName.ROLE_MANAGER) {
                isManagerOfProject = taskRepository.findById(comment.getTaskId()).map(task -> {
                    return task.getProject() != null 
                            && (task.getProject().getMembers().contains(currentUser)
                                || (task.getProject().getCreatedBy() != null && task.getProject().getCreatedBy().getId().equals(currentUser.getId())));
                }).orElse(false);
            }
            
            if (!isCreator && !isHead && !isManagerOfProject) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to delete this comment!"));
            }
            
            commentRepository.delete(comment);
            return ResponseEntity.ok(new MessageResponse("Comment deleted successfully!"));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Comment not found!")));
    }

    @GetMapping("/{taskId}/activities")
    @PreAuthorize("hasAnyRole('HEAD', 'MANAGER', 'EMPLOYEE')")
    public ResponseEntity<?> getActivitiesByTaskId(@PathVariable Long taskId) {
        List<myself.workflow.models.mongo.ActivityLog> logs = activityLogRepository.findByEntityTypeAndEntityId("TASK", taskId);
        List<myself.workflow.dto.ActivityLogResponse> responseList = logs.stream().map(log -> {
            String fullName = userRepository.findById(log.getUserId())
                    .map(User::getFullName)
                    .orElse("Unknown User");
            return new myself.workflow.dto.ActivityLogResponse(
                    log.getId(),
                    log.getAction(),
                    fullName,
                    log.getTimestamp()
            );
        }).toList();
        return ResponseEntity.ok(responseList);
    }

    private void logActivity(Long taskId, String action, Long userId) {
        myself.workflow.models.mongo.ActivityLog log = new myself.workflow.models.mongo.ActivityLog();
        log.setEntityType("TASK");
        log.setEntityId(taskId);
        log.setAction(action);
        log.setUserId(userId);
        log.setTimestamp(LocalDateTime.now());
        activityLogRepository.save(log);
    }

    private void createNotification(Long recipientId, String type, String title, String message, Task task) {
        myself.workflow.models.mongo.Notification notification = new myself.workflow.models.mongo.Notification();
        notification.setRecipientId(recipientId);
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        if (task != null) {
            notification.setTaskId(task.getId());
            notification.setTaskTitle(task.getTitle());
            if (task.getProject() != null) {
                notification.setProjectId(task.getProject().getId());
                notification.setProjectName(task.getProject().getName());
            }
        }
        notificationRepository.save(notification);
    }

}

