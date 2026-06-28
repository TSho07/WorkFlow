package myself.workflow.services;

import myself.workflow.models.jpa.User;
import org.springframework.http.ResponseEntity;
import java.util.Map;

public interface CommentService {
    ResponseEntity<?> getCommentsByTaskId(Long taskId, User currentUser);
    ResponseEntity<?> createComment(Long taskId, Map<String, String> body, User currentUser);
    ResponseEntity<?> updateComment(String commentId, Map<String, String> body, User currentUser);
    ResponseEntity<?> deleteComment(String commentId, User currentUser);
}
