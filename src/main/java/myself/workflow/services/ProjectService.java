package myself.workflow.services;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.User;
import org.springframework.http.ResponseEntity;

import java.util.List;

public interface ProjectService {
    List<Project> getAllProjects(User currentUser);
    ResponseEntity<?> createProject(Project project, User currentUser);
    ResponseEntity<?> updateProject(Long id, Project projectDetails, User currentUser);
    ResponseEntity<?> deleteProject(Long id, User currentUser);
    List<Long> getBusyUsers();
    ResponseEntity<?> addMember(Long id, Long userId, User currentUser);
    ResponseEntity<?> removeMember(Long id, Long userId, User currentUser);
    ResponseEntity<?> getProjectReport(Long id, User currentUser);
}
