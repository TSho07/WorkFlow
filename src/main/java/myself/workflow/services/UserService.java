package myself.workflow.services;

import myself.workflow.models.jpa.User;
import myself.workflow.dto.UpdateUserRequest;
import org.springframework.http.ResponseEntity;

import java.util.List;

public interface UserService {
    List<User> getAllUsers();
    User getUserById(Long id);
    User getUserByUsername(String username);
    ResponseEntity<?> updateUser(Long id, UpdateUserRequest updateRequest, Long currentUserId);
    ResponseEntity<?> deleteUser(Long id, Long currentUserId);
}
