package myself.workflow.repositories.jpa;

import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByProjectId(Long projectId);
    List<Task> findByAssigneeId(Long assigneeId);
    List<Task> findByReporterId(Long reporterId);
    List<Task> findByProjectMembersContaining(User member);
}
