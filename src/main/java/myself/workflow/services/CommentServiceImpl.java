package myself.workflow.services;

import myself.workflow.models.jpa.User;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.dto.MessageResponse;
import myself.workflow.repositories.jpa.TaskRepository;
import myself.workflow.repositories.mongo.CommentRepository;
import myself.workflow.repositories.mongo.NotificationRepository;
import myself.workflow.repositories.jpa.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
public class CommentServiceImpl implements CommentService {

    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    private void createNotification(Long recipientId, String type, String title, String message, myself.workflow.models.jpa.Task task) {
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

    @Override
    public ResponseEntity<?> getCommentsByTaskId(Long taskId, User currentUser) {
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

    @Override
    public ResponseEntity<?> createComment(Long taskId, Map<String, String> body, User currentUser) {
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

    @Override
    public ResponseEntity<?> updateComment(String commentId, Map<String, String> body, User currentUser) {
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

    @Override
    public ResponseEntity<?> deleteComment(String commentId, User currentUser) {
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
}
