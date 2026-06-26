package myself.workflow.controllers;

import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

import myself.workflow.dto.MessageResponse;
import myself.workflow.dto.UpdateUserRequest;
import myself.workflow.models.jpa.RoleName;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import jakarta.validation.Valid;

import myself.workflow.security.UserDetailsImpl;
import org.springframework.security.core.context.SecurityContextHolder;

@RestController
@RequestMapping("/api/users")
public class UserController {
    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder encoder;

    @GetMapping("")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD', 'MANAGER', 'EMPLOYEE')")
    public List<User> getAllUsers() {
        List<User> users = userRepository.findAll();
        
        // Sắp xếp theo Role: ADMIN (0) -> MANAGER (1) -> EMPLOYEE (2)
        // Nếu cùng role thì sắp xếp theo username
        users.sort((u1, u2) -> {
            int roleCompare = u1.getRole().compareTo(u2.getRole());
            if (roleCompare != 0) {
                return roleCompare;
            }
            return u1.getUsername().compareTo(u2.getUsername());
        });
        
        return users;
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> updateUser(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest updateRequest) {
        UserDetailsImpl currentUser = (UserDetailsImpl) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        
        return userRepository.findById(id).map(user -> {
            // Kiểm tra: Nếu là Admin thì chỉ Admin chính mình mới được sửa
            if (user.getRole() == RoleName.ROLE_ADMIN && !user.getId().equals(currentUser.getId())) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You do not have permission to edit other Administrators!"));
            }

            user.setFullName(updateRequest.getFullName());
            user.setEmail(updateRequest.getEmail());
            user.setRole(RoleName.valueOf(updateRequest.getRole()));
            
            userRepository.save(user);
            return ResponseEntity.ok(new MessageResponse("User updated successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> deleteUser(@PathVariable Long id) {
        UserDetailsImpl currentUser = (UserDetailsImpl) SecurityContextHolder.getContext().getAuthentication().getPrincipal();

        return userRepository.findById(id).map(user -> {
            // Không cho phép tự xóa bản thân hoặc xóa Admin khác
            if (user.getRole() == RoleName.ROLE_ADMIN) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Cannot delete Administrator accounts!"));
            }
            
            if (user.getId().equals(currentUser.getId())) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: You cannot delete yourself!"));
            }

            userRepository.delete(user);
            return ResponseEntity.ok(new MessageResponse("User deleted successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
