package myself.workflow.repositories.jpa;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    List<Project> findByCreatedByIdOrMembersContaining(Long creatorId, User member);
    List<Project> findByMembersContaining(User member);
    boolean existsByStatusAndMembersContaining(String status, User member);
    boolean existsByStatusAndMembersContainingAndIdNot(String status, User member, Long id);

    @org.springframework.data.jpa.repository.Query("SELECT DISTINCT m.id FROM Project p JOIN p.members m WHERE p.status = 'ACTIVE'")
    java.util.List<Long> findUserIdsInActiveProjects();
}
