package myself.workflow.services;

import myself.workflow.dto.LoginRequest;
import myself.workflow.dto.SignUpRequest;
import myself.workflow.dto.VerifyCodeRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import java.util.Map;

public interface AuthService {
    ResponseEntity<?> authenticateUser(LoginRequest loginRequest);
    ResponseEntity<?> verify2FA(VerifyCodeRequest request);
    ResponseEntity<?> setup2FA(Authentication authentication);
    ResponseEntity<?> enable2FA(Authentication authentication, Map<String, String> body);
    ResponseEntity<?> disable2FA(Authentication authentication);
    ResponseEntity<?> registerUser(SignUpRequest signUpRequest);
}
