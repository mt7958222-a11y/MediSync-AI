package com.medisync.service;

import com.medisync.dto.LoginRequest;
import com.medisync.dto.LoginResponse;
import com.medisync.dto.RegisterRequest;
import com.medisync.entity.Hospital;
import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.UserRepository;
import com.medisync.security.JwtService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Arrays;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository users;

    @Mock
    private HospitalRepository hospitals;

    @Mock
    private PasswordEncoder encoder;

    @Mock
    private JwtService jwt;

    @InjectMocks
    private AuthService authService;

    private User testUser;

    @BeforeEach
    void setUp() {
        testUser = User.builder()
                .id("user-123")
                .name("Test User")
                .email("test@example.com")
                .passwordHash("encoded-password")
                .role(UserRole.ADMIN)
                .hospitalId(null)
                .active(true)
                .build();
    }

    // =========================
    // LOGIN TESTS
    // =========================

    @Test
    void loginShouldSucceedWithValidCredentials() {

        when(users.findByEmail("test@example.com"))
                .thenReturn(Optional.of(testUser));

        when(encoder.matches("password123", "encoded-password"))
                .thenReturn(true);

        when(jwt.generate(testUser))
                .thenReturn("test-jwt-token");

        LoginResponse response = authService.login(
                new LoginRequest("test@example.com", "password123")
        );

        assertNotNull(response);

        verify(users).findByEmail("test@example.com");
        verify(encoder).matches("password123", "encoded-password");
        verify(jwt).generate(testUser);
    }

    @Test
    void loginShouldNormalizeEmail() {

        when(users.findByEmail("test@example.com"))
                .thenReturn(Optional.of(testUser));

        when(encoder.matches("password123", "encoded-password"))
                .thenReturn(true);

        when(jwt.generate(testUser))
                .thenReturn("test-token");

        authService.login(
                new LoginRequest("  TEST@EXAMPLE.COM  ", "password123")
        );

        verify(users).findByEmail("test@example.com");
    }

    @Test
    void loginShouldFailWhenUserDoesNotExist() {

        when(users.findByEmail("unknown@example.com"))
                .thenReturn(Optional.empty());

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(
                        new LoginRequest("unknown@example.com", "password123")
                )
        );

        verify(jwt, never()).generate(any());
    }

    @Test
    void loginShouldFailWhenAccountIsDeactivated() {

        testUser.setActive(false);

        when(users.findByEmail("test@example.com"))
                .thenReturn(Optional.of(testUser));

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(
                        new LoginRequest("test@example.com", "password123")
                )
        );

        verify(encoder, never()).matches(any(), any());
        verify(jwt, never()).generate(any());
    }

    @Test
    void loginShouldFailWithIncorrectPassword() {

        when(users.findByEmail("test@example.com"))
                .thenReturn(Optional.of(testUser));

        when(encoder.matches("wrong-password", "encoded-password"))
                .thenReturn(false);

        assertThrows(
                BadCredentialsException.class,
                () -> authService.login(
                        new LoginRequest("test@example.com", "wrong-password")
                )
        );

        verify(jwt, never()).generate(any());
    }

    // =========================
    // REGISTRATION TESTS
    // =========================

    @Test
    void registerShouldCreateAdminSuccessfully() {

        when(users.findByEmail("admin@example.com"))
                .thenReturn(Optional.empty());

        when(encoder.encode("password123"))
                .thenReturn("encoded-password");

        when(users.save(any(User.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RegisterRequest request = new RegisterRequest(
                "Admin User",
                "admin@example.com",
                "password123",
                UserRole.ADMIN,
                null
        );

        User savedUser = authService.register(request);

        assertNotNull(savedUser);
        assertEquals("Admin User", savedUser.getName());
        assertEquals("admin@example.com", savedUser.getEmail());
        assertEquals(UserRole.ADMIN, savedUser.getRole());
        assertNull(savedUser.getHospitalId());
        assertTrue(savedUser.isActive());
        assertNotNull(savedUser.getCreatedAt());

        verify(users).save(any(User.class));
    }

    @Test
    void registerShouldCreateFacilityUserSuccessfully() {

        UserRole facilityRole = Arrays.stream(UserRole.values())
                .filter(role -> role != UserRole.ADMIN)
                .findFirst()
                .orElseThrow();

        when(users.findByEmail("staff@example.com"))
                .thenReturn(Optional.empty());

        when(hospitals.findById("hospital-123"))
                .thenReturn(Optional.of(mock(Hospital.class)));

        when(encoder.encode("password123"))
                .thenReturn("encoded-password");

        when(users.save(any(User.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RegisterRequest request = new RegisterRequest(
                "Hospital Staff",
                "staff@example.com",
                "password123",
                facilityRole,
                "hospital-123"
        );

        User savedUser = authService.register(request);

        assertNotNull(savedUser);
        assertEquals("staff@example.com", savedUser.getEmail());
        assertEquals("hospital-123", savedUser.getHospitalId());
        assertEquals(facilityRole, savedUser.getRole());
        assertTrue(savedUser.isActive());

        verify(hospitals).findById("hospital-123");
        verify(users).save(any(User.class));
    }

    @Test
    void registerShouldNormalizeEmail() {

        when(users.findByEmail("admin@example.com"))
                .thenReturn(Optional.empty());

        when(encoder.encode("password123"))
                .thenReturn("encoded-password");

        when(users.save(any(User.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RegisterRequest request = new RegisterRequest(
                "Admin",
                "  ADMIN@EXAMPLE.COM  ",
                "password123",
                UserRole.ADMIN,
                null
        );

        User savedUser = authService.register(request);

        assertEquals("admin@example.com", savedUser.getEmail());

        verify(users).findByEmail("admin@example.com");
    }

    @Test
    void registerShouldFailForDuplicateEmail() {

        when(users.findByEmail("test@example.com"))
                .thenReturn(Optional.of(testUser));

        RegisterRequest request = new RegisterRequest(
                "Test User",
                "test@example.com",
                "password123",
                UserRole.ADMIN,
                null
        );

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> authService.register(request)
        );

        verify(users, never()).save(any(User.class));
    }

    @Test
    void registerShouldFailWhenHospitalIdIsMissing() {

        UserRole facilityRole = Arrays.stream(UserRole.values())
                .filter(role -> role != UserRole.ADMIN)
                .findFirst()
                .orElseThrow();

        when(users.findByEmail("staff@example.com"))
                .thenReturn(Optional.empty());

        RegisterRequest request = new RegisterRequest(
                "Staff User",
                "staff@example.com",
                "password123",
                facilityRole,
                null
        );

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> authService.register(request)
        );

        verify(hospitals, never()).findById(any());
        verify(users, never()).save(any(User.class));
    }

    @Test
    void registerShouldFailWhenHospitalDoesNotExist() {

        UserRole facilityRole = Arrays.stream(UserRole.values())
                .filter(role -> role != UserRole.ADMIN)
                .findFirst()
                .orElseThrow();

        when(users.findByEmail("staff@example.com"))
                .thenReturn(Optional.empty());

        when(hospitals.findById("invalid-hospital"))
                .thenReturn(Optional.empty());

        RegisterRequest request = new RegisterRequest(
                "Staff User",
                "staff@example.com",
                "password123",
                facilityRole,
                "invalid-hospital"
        );

        assertThrows(
                ResourceNotFoundException.class,
                () -> authService.register(request)
        );

        verify(users, never()).save(any(User.class));
    }

    @Test
    void registerShouldEncodePasswordBeforeSaving() {

        when(users.findByEmail("admin@example.com"))
                .thenReturn(Optional.empty());

        when(encoder.encode("password123"))
                .thenReturn("secure-encoded-password");

        when(users.save(any(User.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        RegisterRequest request = new RegisterRequest(
                "Admin",
                "admin@example.com",
                "password123",
                UserRole.ADMIN,
                null
        );

        User savedUser = authService.register(request);

        assertEquals(
                "secure-encoded-password",
                savedUser.getPasswordHash()
        );

        verify(encoder).encode("password123");
    }
}