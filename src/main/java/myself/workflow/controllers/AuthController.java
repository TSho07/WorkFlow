package myself.workflow.controllers;

import jakarta.validation.Valid;
import myself.workflow.dto.LoginRequest;
import myself.workflow.dto.SignUpRequest;
import myself.workflow.dto.VerifyCodeRequest;
import myself.workflow.services.AuthService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    
    @Autowired
    private AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<?> authenticateUser(@Valid @RequestBody LoginRequest loginRequest) {
        return authService.authenticateUser(loginRequest);
    }

    @PostMapping("/2fa/verify")
    public ResponseEntity<?> verify2FA(@Valid @RequestBody VerifyCodeRequest request) {
        return authService.verify2FA(request);
    }

    @GetMapping("/2fa/setup")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> setup2FA(Authentication authentication) {
        return authService.setup2FA(authentication);
    }

    @PostMapping("/2fa/enable")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> enable2FA(Authentication authentication, @RequestBody Map<String, String> body) {
        return authService.enable2FA(authentication, body);
    }

    @PostMapping("/2fa/disable")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> disable2FA(Authentication authentication) {
        return authService.disable2FA(authentication);
    }

    @PostMapping("/signup")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> registerUser(@Valid @RequestBody SignUpRequest signUpRequest) {
        return authService.registerUser(signUpRequest);
    }
}
