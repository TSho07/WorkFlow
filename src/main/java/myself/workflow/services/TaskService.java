package myself.workflow.services;

import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.User;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import java.util.List;
import java.util.Map;

public interface TaskService {
    List<Task> getAllTasks(User currentUser);
    List<Task> getTasksByProject(Long projectId, User currentUser);
    ResponseEntity<?> getTaskById(Long id, User currentUser);
    ResponseEntity<?> createTask(Long projectId, Task task, User currentUser);
    ResponseEntity<?> updateTask(Long id, Task taskDetails, User currentUser);
    ResponseEntity<?> assignTask(Long id, Long userId, User currentUser);
    ResponseEntity<?> updateStatus(Long id, Map<String, String> body, User currentUser);
    ResponseEntity<?> updateProgress(Long id, Map<String, Object> body, User currentUser);
    ResponseEntity<?> uploadReport(Long id, MultipartFile file, User currentUser);
    ResponseEntity<?> getReportsByTask(Long id, User currentUser);
    ResponseEntity<?> downloadReport(String fileName, User currentUser);
    ResponseEntity<?> getActivitiesByTaskId(Long taskId, User currentUser);
}
