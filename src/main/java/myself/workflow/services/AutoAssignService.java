package myself.workflow.services;

import myself.workflow.dto.AutoAssignPreviewRequest;
import myself.workflow.models.jpa.User;
import org.springframework.http.ResponseEntity;

public interface AutoAssignService {
    ResponseEntity<?> previewAutoAssign(Long projectId, AutoAssignPreviewRequest request, User currentUser);
    ResponseEntity<?> autoAssignTask(Long taskId, boolean includeManagers, User currentUser);
    ResponseEntity<?> autoAssignAllUnassignedInProject(Long projectId, boolean includeManagers, User currentUser);
}
