package myself.workflow.repositories.jpa;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.Task;
import myself.workflow.models.jpa.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByProjectId(Long projectId);
    List<Task> findByProjectIdAndAssigneeId(Long projectId, Long assigneeId);
    List<Task> findByAssigneeId(Long assigneeId);
    List<Task> findByAssigneeIn(Collection<User> assignees);
    List<Task> findByProjectIdAndAssigneeIsNull(Long projectId);
    List<Task> findByReporterId(Long reporterId);
    List<Task> findByProjectMembersContaining(User member);
    List<Task> findByProjectIn(Collection<Project> projects);
}
