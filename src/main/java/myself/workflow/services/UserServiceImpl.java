package myself.workflow.services;

import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.dto.MessageResponse;
import myself.workflow.dto.UpdateUserRequest;
import myself.workflow.models.jpa.RoleName;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class UserServiceImpl implements UserService {
    
    @Autowired
    private UserRepository userRepository;

    @Override
    @Cacheable(value = "allUsers")
    public List<User> getAllUsers() {
        List<User> users = new ArrayList<>(userRepository.findAll());
        users.sort((u1, u2) -> {
            int roleCompare = u1.getRole().compareTo(u2.getRole());
            if (roleCompare != 0) {
                return roleCompare;
            }
            return u1.getUsername().compareTo(u2.getUsername());
        });
        return users;
    }

    @Override
    @Cacheable(value = "usersById", key = "#id")
    public User getUserById(Long id) {
        if (id == null) return null;
        return userRepository.findById(id).orElse(null);
    }

    @Override
    @Cacheable(value = "usersByUsername", key = "#username")
    public User getUserByUsername(String username) {
        if (username == null) return null;
        return userRepository.findByUsername(username).orElse(null);
    }

    @Override
    @Caching(evict = {
        @CacheEvict(value = "usersById", key = "#id"),
        @CacheEvict(value = "usersByUsername", allEntries = true),
        @CacheEvict(value = "allUsers", allEntries = true)
    })
    public ResponseEntity<?> updateUser(Long id, UpdateUserRequest updateRequest, Long currentUserId) {
        return userRepository.findById(id).map(user -> {
            if (user.getRole() == RoleName.ROLE_ADMIN && !user.getId().equals(currentUserId)) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to edit other Administrators!"));
            }

            user.setFullName(updateRequest.getFullName());
            user.setEmail(updateRequest.getEmail());
            user.setRole(RoleName.valueOf(updateRequest.getRole()));
            
            userRepository.save(user);
            return ResponseEntity.ok(new MessageResponse("User updated successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Override
    @Caching(evict = {
        @CacheEvict(value = "usersById", key = "#id"),
        @CacheEvict(value = "usersByUsername", allEntries = true),
        @CacheEvict(value = "allUsers", allEntries = true)
    })
    public ResponseEntity<?> deleteUser(Long id, Long currentUserId) {
        return userRepository.findById(id).map(user -> {
            if (user.getRole() == RoleName.ROLE_ADMIN) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Cannot delete Administrator accounts!"));
            }
            
            if (user.getId().equals(currentUserId)) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You cannot delete yourself!"));
            }

            try {
                userRepository.delete(user);
                return ResponseEntity.ok(new MessageResponse("User deleted successfully!"));
            } catch (org.springframework.dao.DataIntegrityViolationException e) {
                return ResponseEntity.status(400).body(new MessageResponse("Error: Cannot delete user because they are associated with existing projects or tasks."));
            }
        }).orElse(ResponseEntity.notFound().build());
    }
}
