package myself.workflow.services;

import jakarta.validation.Valid;
import myself.workflow.dto.JwtResponse;
import myself.workflow.dto.LoginRequest;
import myself.workflow.dto.MessageResponse;
import myself.workflow.dto.SignUpRequest;
import myself.workflow.models.jpa.RoleName;
import myself.workflow.models.jpa.User;
import myself.workflow.repositories.jpa.UserRepository;
import myself.workflow.security.UserDetailsImpl;
import myself.workflow.security.jwt.JwtUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

@org.springframework.stereotype.Service
public class AuthServiceImpl implements AuthService {
    @Autowired
    AuthenticationManager authenticationManager;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder encoder;

    @Autowired
    JwtUtils jwtUtils;

    @Autowired
    myself.workflow.security.TwoFactorService twoFactorService;

    @Autowired(required = false)
    private CacheManager cacheManager;

    private void evictUserCaches() {
        if (cacheManager != null) {
            for (String cacheName : List.of("usersById", "usersByUsername", "allUsers")) {
                var cache = cacheManager.getCache(cacheName);
                if (cache != null) cache.clear();
            }
        }
    }

    @Override
    public ResponseEntity<?> authenticateUser(LoginRequest loginRequest) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(loginRequest.getUsername(), loginRequest.getPassword()));

            UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
            User user = userRepository.findByUsername(userDetails.getUsername()).orElse(null);
            
            if (user != null && user.isTwoFactorEnabled()) {
                return ResponseEntity.accepted().body(java.util.Map.of("mfaRequired", true, "username", user.getUsername()));
            }

            SecurityContextHolder.getContext().setAuthentication(authentication);
            String jwt = jwtUtils.generateJwtToken(authentication);

            String role = userDetails.getAuthorities().stream()
                    .findFirst()
                    .map(item -> item.getAuthority())
                    .orElse(null);

            return ResponseEntity.ok(new JwtResponse(jwt,
                    userDetails.getId(),
                    userDetails.getUsername(),
                    userDetails.getEmail(),
                    userDetails.getFullName(),
                    role));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(401).body(new MessageResponse("Error: Incorrect username or password!"));
        } catch (Exception e) {
            System.err.println("System error during login: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500).body(new MessageResponse("System error during login: " + e.getMessage()));
        }
    }

    @Override
    public ResponseEntity<?> verify2FA(myself.workflow.dto.VerifyCodeRequest request) {
        User user = userRepository.findByUsername(request.getUsername()).orElse(null);
        if (user == null || !user.isTwoFactorEnabled()) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: 2FA is not enabled for this user."));
        }

        boolean isValid = twoFactorService.isOtpValid(user.getTwoFactorSecret(), request.getCode());
        if (!isValid) {
            return ResponseEntity.status(401).body(new MessageResponse("Error: Invalid 2FA code."));
        }

        // Generate JWT since 2FA is successful
        UserDetailsImpl userDetails = UserDetailsImpl.build(user);
        Authentication authentication = new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(authentication);
        String jwt = jwtUtils.generateJwtToken(authentication);
        
        String role = userDetails.getAuthorities().stream().findFirst().map(item -> item.getAuthority()).orElse(null);

        return ResponseEntity.ok(new JwtResponse(jwt,
                userDetails.getId(),
                userDetails.getUsername(),
                userDetails.getEmail(),
                userDetails.getFullName(),
                role));
    }

    @Override
    public ResponseEntity<?> setup2FA(Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findByUsername(userDetails.getUsername()).orElse(null);
        if (user == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: User not found."));
        }

        String secret = twoFactorService.generateNewSecret();
        user.setTwoFactorSecret(secret); // Store it temporarily, but don't enable 2FA yet
        userRepository.save(user);
        evictUserCaches();

        try {
            String qrCodeImage = twoFactorService.generateQrCodeImageUri(secret, user.getUsername());
            return ResponseEntity.ok(java.util.Map.of("qrCode", qrCodeImage, "secret", secret));
        } catch (dev.samstevens.totp.exceptions.QrGenerationException e) {
            return ResponseEntity.status(500).body(new MessageResponse("Error generating QR Code"));
        }
    }

    @Override
    public ResponseEntity<?> enable2FA(Authentication authentication, java.util.Map<String, String> body) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findByUsername(userDetails.getUsername()).orElse(null);
        if (user == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: User not found."));
        }

        String code = body.get("code");
        if (user.getTwoFactorSecret() == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: Please call /2fa/setup first."));
        }

        boolean isValid = twoFactorService.isOtpValid(user.getTwoFactorSecret(), code);
        if (!isValid) {
            return ResponseEntity.status(400).body(new MessageResponse("Error: Invalid 2FA code."));
        }

        user.setTwoFactorEnabled(true);
        userRepository.save(user);
        evictUserCaches();
        return ResponseEntity.ok(new MessageResponse("2FA successfully enabled."));
    }

    @Override
    public ResponseEntity<?> disable2FA(Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findByUsername(userDetails.getUsername()).orElse(null);
        if (user != null) {
            user.setTwoFactorEnabled(false);
            user.setTwoFactorSecret(null);
            userRepository.save(user);
            evictUserCaches();
        }
        return ResponseEntity.ok(new MessageResponse("2FA successfully disabled."));
    }

    @Override
    public ResponseEntity<?> registerUser(SignUpRequest signUpRequest) {
        System.out.println("Đang tạo người dùng mới: " + signUpRequest.getUsername());
        
        if (userRepository.existsByUsername(signUpRequest.getUsername())) {
            return ResponseEntity
                    .badRequest()
                    .body(new MessageResponse("Error: Username already exists!"));
        }

        if (userRepository.existsByEmail(signUpRequest.getEmail())) {
            return ResponseEntity
                    .badRequest()
                    .body(new MessageResponse("Error: Email is already in use!"));
        }

        try {
            User user = new User(signUpRequest.getUsername(),
                    encoder.encode(signUpRequest.getPassword()),
                    signUpRequest.getFullName(),
                    signUpRequest.getEmail(),
                    RoleName.valueOf(signUpRequest.getRole()));

            userRepository.save(user);
            evictUserCaches();
            System.out.println("Tạo người dùng thành công: " + signUpRequest.getUsername());
        } catch (Exception e) {
            System.err.println("Error saving user: " + e.getMessage());
            return ResponseEntity.internalServerError().body(new MessageResponse("System error: " + e.getMessage()));
        }

        return ResponseEntity.ok(new MessageResponse("User registered successfully!"));
    }
}
