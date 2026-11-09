package myself.workflow.services;

import myself.workflow.models.jpa.Project;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.ProjectRepository;
import myself.workflow.repositories.jpa.TaskRepository;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.dto.MessageResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ProjectServiceImpl implements ProjectService {

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Override
    public List<Project> getAllProjects(User currentUser) {
        if (currentUser.getRole() == RoleName.ROLE_HEAD) {
            return projectRepository.findAll();
        } else if (currentUser.getRole() == RoleName.ROLE_MANAGER) {
            return projectRepository.findByCreatedByIdOrMembersContaining(currentUser.getId(), currentUser);
        } else {
            return projectRepository.findByMembersContaining(currentUser);
        }
    }

    @Override
    @CacheEvict(value = "busyUsers", allEntries = true)
    public ResponseEntity<?> createProject(Project project, User currentUser) {
        if (project.getStatus() == null || project.getStatus().isEmpty()) {
            project.setStatus("ACTIVE");
        }

        project.setCreatedBy(currentUser);
        project.setCreatedAt(LocalDateTime.now());
        
        project.getMembers().add(currentUser);
        
        Project savedProject = projectRepository.save(project);
        return ResponseEntity.ok(savedProject);
    }

    @Override
    @CacheEvict(value = "busyUsers", allEntries = true)
    public ResponseEntity<?> updateProject(Long id, Project projectDetails, User currentUser) {
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            
            if (!isHead) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Only the Head of Department has permission to edit the project!"));
            }

            if (!"ACTIVE".equals(project.getStatus()) && "ACTIVE".equals(projectDetails.getStatus())) {
                for (User member : project.getMembers()) {
                    if (member.getRole() != RoleName.ROLE_MANAGER && member.getRole() != RoleName.ROLE_EMPLOYEE) continue;
                    
                    boolean alreadyInAnotherActiveProject = projectRepository.existsByStatusAndMembersContainingAndIdNot("ACTIVE", member, id);
                    
                    if (alreadyInAnotherActiveProject) {
                        String roleName = member.getRole() == RoleName.ROLE_MANAGER ? "Manager" : "Employee";
                        return ResponseEntity.badRequest().body(new MessageResponse("Error: " + roleName + " " + member.getFullName() + " is already participating in another active project!"));
                    }
                }
            }

            project.setName(projectDetails.getName());
            project.setDescription(projectDetails.getDescription());
            project.setStatus(projectDetails.getStatus());
            project.setReason(projectDetails.getReason());
            project.setDueDate(projectDetails.getDueDate());

            if ("ACTIVE".equals(project.getStatus())) {
                project.setReason(null);
            }

            return ResponseEntity.ok(projectRepository.save(project));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Override
    @CacheEvict(value = "busyUsers", allEntries = true)
    public ResponseEntity<?> deleteProject(Long id, User currentUser) {
        return projectRepository.findById(id).map(project -> {
            if (currentUser.getRole() != RoleName.ROLE_HEAD) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Only the Head of Department has permission to delete the project!"));
            }

            projectRepository.delete(project);
            return ResponseEntity.ok().build();
        }).orElse(ResponseEntity.notFound().build());
    }

    @Override
    @Cacheable(value = "busyUsers")
    public List<Long> getBusyUsers() {
        return projectRepository.findUserIdsInActiveProjects();
    }

    @Override
    @CacheEvict(value = "busyUsers", allEntries = true)
    public ResponseEntity<?> addMember(Long id, Long userId, User currentUser) {
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManagerMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()) && m.getRole() == RoleName.ROLE_MANAGER);

            if (!isHead && !isManagerMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to manage members!"));
            }

            if ("COMPLETED".equals(project.getStatus())) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: Cannot add members because the project has been COMPLETED!"));
            }

            return userRepository.findById(userId).map(userToAdd -> {
                if (userToAdd.getRole() == RoleName.ROLE_ADMIN) {
                    return ResponseEntity.badRequest().body(new MessageResponse("Error: Cannot add Administrator to the project!"));
                }

                if (currentUser.getRole() == RoleName.ROLE_MANAGER && userToAdd.getRole() != RoleName.ROLE_EMPLOYEE) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: Managers are only allowed to add Employees to the project!"));
                }

                if ("ACTIVE".equals(project.getStatus()) && (userToAdd.getRole() == RoleName.ROLE_MANAGER || userToAdd.getRole() == RoleName.ROLE_EMPLOYEE)) {
                    boolean alreadyInOtherActiveProject = projectRepository.existsByStatusAndMembersContainingAndIdNot("ACTIVE", userToAdd, id);
                    if (alreadyInOtherActiveProject) {
                        String roleName = userToAdd.getRole() == RoleName.ROLE_MANAGER ? "Manager" : "Employee";
                        return ResponseEntity.badRequest().body(new MessageResponse("Error: " + roleName + " " + userToAdd.getFullName() + " has already participated in another active project!"));
                    }
                }

                project.getMembers().add(userToAdd);
                projectRepository.save(project);
                return ResponseEntity.ok(new MessageResponse("Member added to project successfully!"));
            }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: User not found!")));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }

    @Override
    @CacheEvict(value = "busyUsers", allEntries = true)
    public ResponseEntity<?> removeMember(Long id, Long userId, User currentUser) {
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isManagerMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()) && m.getRole() == RoleName.ROLE_MANAGER);

            if (!isHead && !isManagerMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to remove members!"));
            }

            if ("COMPLETED".equals(project.getStatus())) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: Cannot remove members because the project has been COMPLETED!"));
            }

            return userRepository.findById(userId).map(userToRemove -> {
                if (currentUser.getRole() == RoleName.ROLE_MANAGER && userToRemove.getRole() != RoleName.ROLE_EMPLOYEE) {
                    return ResponseEntity.status(403).body(new MessageResponse("Error: Managers are only allowed to remove Employees from the project!"));
                }

                project.getMembers().remove(userToRemove);
                projectRepository.save(project);
                return ResponseEntity.ok(new MessageResponse("Member removed from project successfully!"));
            }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: User not found!")));
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }

    @Override
    public ResponseEntity<?> getProjectReport(Long id, User currentUser) {
        return projectRepository.findById(id).map(project -> {
            boolean isHead = currentUser.getRole() == RoleName.ROLE_HEAD;
            boolean isMember = project.getMembers().stream().anyMatch(m -> m.getId().equals(currentUser.getId()));
            
            if (!isHead && !isMember) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to view this project report!"));
            }

            List<myself.workflow.models.jpa.Task> tasks = taskRepository.findByProjectId(project.getId());
            
            long totalTasks = tasks.size();
            long newTasks = tasks.stream().filter(t -> "NEW".equals(t.getStatus())).count();
            long inProgressTasks = tasks.stream().filter(t -> "IN_PROGRESS".equals(t.getStatus())).count();
            long closedTasks = tasks.stream().filter(t -> "CLOSED".equals(t.getStatus())).count();
            long cancelledTasks = tasks.stream().filter(t -> "CANCELLED".equals(t.getStatus())).count();
            
            double averageProgress = 0.0;
            if (totalTasks > 0) {
                double totalProgress = tasks.stream().mapToDouble(myself.workflow.models.jpa.Task::getProgress).sum();
                averageProgress = totalProgress / totalTasks;
            }

            List<java.util.Map<String, Object>> memberStats = new java.util.ArrayList<>();
            for (User member : project.getMembers()) {
                if (member.getRole() == RoleName.ROLE_EMPLOYEE) {
                    List<myself.workflow.models.jpa.Task> memberTasks = tasks.stream()
                            .filter(t -> t.getAssignee() != null && t.getAssignee().getId().equals(member.getId()))
                            .toList();
                    long mTotal = memberTasks.size();
                    long mClosed = memberTasks.stream().filter(t -> "CLOSED".equals(t.getStatus())).count();
                    double mProgress = 0.0;
                    if (mTotal > 0) {
                        mProgress = memberTasks.stream().mapToDouble(myself.workflow.models.jpa.Task::getProgress).sum() / mTotal;
                    }
                    
                    java.util.Map<String, Object> stat = new java.util.HashMap<>();
                    stat.put("memberId", member.getId());
                    stat.put("fullName", member.getFullName());
                    stat.put("username", member.getUsername());
                    stat.put("totalTasks", mTotal);
                    stat.put("closedTasks", mClosed);
                    stat.put("averageProgress", mProgress);
                    
                    memberStats.add(stat);
                }
            }

            java.util.Map<String, Object> report = new java.util.HashMap<>();
            report.put("projectId", project.getId());
            report.put("projectName", project.getName());
            report.put("description", project.getDescription());
            report.put("status", project.getStatus());
            report.put("reason", project.getReason());
            report.put("totalTasks", totalTasks);
            report.put("newTasks", newTasks);
            report.put("inProgressTasks", inProgressTasks);
            report.put("closedTasks", closedTasks);
            report.put("cancelledTasks", cancelledTasks);
            report.put("averageProgress", averageProgress);
            report.put("memberStats", memberStats);
            
            return ResponseEntity.ok(report);
        }).orElse(ResponseEntity.status(404).body(new MessageResponse("Error: Project not found!")));
    }
}
