package com.medisync.service;

import com.medisync.dto.UserResponse;
import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserManagementServiceTest {

    @Mock
    private UserRepository users;

    @InjectMocks
    private UserManagementService userManagementService;

    private User createUser(
            String id,
            String name,
            String email,
            UserRole role,
            boolean active
    ) {
        return User.builder()
                .id(id)
                .name(name)
                .email(email)
                .passwordHash("hashed-password")
                .role(role)
                .hospitalId("hospital-1")
                .createdAt(Instant.parse("2026-01-01T10:00:00Z"))
                .active(active)
                .build();
    }

    @Test
    void getAllUsersReturnsMappedUserResponses() {
        User admin = createUser(
                "user-1", "Admin", "admin@test.com",
                UserRole.ADMIN, true
        );

        User pharmacist = createUser(
                "user-2", "Pharmacist", "pharmacist@test.com",
                UserRole.PHARMACIST, false
        );

        when(users.findAll()).thenReturn(List.of(admin, pharmacist));

        List<UserResponse> result = userManagementService.getAllUsers();

        assertEquals(2, result.size());

        assertEquals("user-1", result.get(0).id());
        assertEquals("Admin", result.get(0).name());
        assertEquals("admin@test.com", result.get(0).email());
        assertEquals(UserRole.ADMIN, result.get(0).role());
        assertEquals("hospital-1", result.get(0).hospitalId());
        assertTrue(result.get(0).active());

        assertEquals("user-2", result.get(1).id());
        assertEquals(UserRole.PHARMACIST, result.get(1).role());
        assertFalse(result.get(1).active());
    }

    @Test
    void getAllUsersReturnsEmptyListWhenNoUsersExist() {
        when(users.findAll()).thenReturn(List.of());

        List<UserResponse> result = userManagementService.getAllUsers();

        assertNotNull(result);
        assertTrue(result.isEmpty());
    }

    @Test
    void updateUserStatusActivatesInactiveUser() {
        User user = createUser(
                "user-1", "Pharmacist", "pharmacist@test.com",
                UserRole.PHARMACIST, false
        );

        when(users.findById("user-1")).thenReturn(Optional.of(user));
        when(users.save(user)).thenReturn(user);

        UserResponse result = userManagementService.updateUserStatus(
                "user-1", true, "admin-1"
        );

        assertTrue(result.active());
        assertEquals("user-1", result.id());
        assertEquals(UserRole.PHARMACIST, result.role());

        verify(users).save(user);
    }

    @Test
    void updateUserStatusDeactivatesOtherNonAdminUser() {
        User user = createUser(
                "user-2", "Pharmacist", "pharmacist@test.com",
                UserRole.PHARMACIST, true
        );

        when(users.findById("user-2")).thenReturn(Optional.of(user));
        when(users.save(user)).thenReturn(user);

        UserResponse result = userManagementService.updateUserStatus(
                "user-2", false, "admin-1"
        );

        assertFalse(result.active());
        verify(users).save(user);
    }

    @Test
    void updateUserStatusThrowsWhenUserDoesNotExist() {
        when(users.findById("missing-user")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> userManagementService.updateUserStatus(
                        "missing-user", false, "admin-1"
                )
        );

        verify(users, never()).save(any());
    }

    @Test
    void updateUserStatusPreventsUserFromDeactivatingOwnAccount() {
        User user = createUser(
                "admin-1", "Admin", "admin@test.com",
                UserRole.ADMIN, true
        );

        when(users.findById("admin-1")).thenReturn(Optional.of(user));

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> userManagementService.updateUserStatus(
                        "admin-1", false, "admin-1"
                )
        );

        verify(users, never()).save(any());
        verify(users, never()).findAll();
    }

    @Test
    void updateUserStatusPreventsDeactivationOfLastActiveAdmin() {
        User admin = createUser(
                "admin-1", "Admin", "admin@test.com",
                UserRole.ADMIN, true
        );

        when(users.findById("admin-1")).thenReturn(Optional.of(admin));
        when(users.findAll()).thenReturn(List.of(admin));

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> userManagementService.updateUserStatus(
                        "admin-1", false, "another-user"
                )
        );

        verify(users, never()).save(any());
    }

    @Test
    void updateUserStatusAllowsDeactivationWhenMultipleActiveAdminsExist() {
        User admin1 = createUser(
                "admin-1", "Admin One", "admin1@test.com",
                UserRole.ADMIN, true
        );

        User admin2 = createUser(
                "admin-2", "Admin Two", "admin2@test.com",
                UserRole.ADMIN, true
        );

        when(users.findById("admin-1")).thenReturn(Optional.of(admin1));
        when(users.findAll()).thenReturn(List.of(admin1, admin2));
        when(users.save(admin1)).thenReturn(admin1);

        UserResponse result = userManagementService.updateUserStatus(
                "admin-1", false, "admin-2"
        );

        assertFalse(result.active());
        verify(users).save(admin1);
    }

    @Test
    void updateUserStatusAllowsDeactivationOfAlreadyInactiveAdmin() {
        User admin = createUser(
                "admin-1", "Admin", "admin@test.com",
                UserRole.ADMIN, false
        );

        when(users.findById("admin-1")).thenReturn(Optional.of(admin));
        when(users.save(admin)).thenReturn(admin);

        UserResponse result = userManagementService.updateUserStatus(
                "admin-1", false, "another-user"
        );

        assertFalse(result.active());
        verify(users).save(admin);
        verify(users, never()).findAll();
    }

    @Test
    void updateUserStatusAllowsDeactivationOfNonAdminWithoutCountingAdmins() {
        User pharmacist = createUser(
                "user-1", "Pharmacist", "pharmacist@test.com",
                UserRole.PHARMACIST, true
        );

        when(users.findById("user-1")).thenReturn(Optional.of(pharmacist));
        when(users.save(pharmacist)).thenReturn(pharmacist);

        UserResponse result = userManagementService.updateUserStatus(
                "user-1", false, "admin-1"
        );

        assertFalse(result.active());
        verify(users, never()).findAll();
        verify(users).save(pharmacist);
    }

    @Test
    void updateUserStatusKeepsActiveStatusWhenActivationRequested() {
        User user = createUser(
                "user-1", "Manager", "manager@test.com",
                UserRole.FACILITY_MANAGER, true
        );

        when(users.findById("user-1")).thenReturn(Optional.of(user));
        when(users.save(user)).thenReturn(user);

        UserResponse result = userManagementService.updateUserStatus(
                "user-1", true, "admin-1"
        );

        assertTrue(result.active());
        assertEquals("Manager", result.name());
        assertEquals("manager@test.com", result.email());
    }

    @Test
    void updateUserStatusReturnsSavedUserDetails() {
        User user = createUser(
                "user-1", "Manager", "manager@test.com",
                UserRole.FACILITY_MANAGER, false
        );

        User savedUser = createUser(
                "user-1", "Updated Manager", "updated@test.com",
                UserRole.FACILITY_MANAGER, true
        );

        when(users.findById("user-1")).thenReturn(Optional.of(user));
        when(users.save(user)).thenReturn(savedUser);

        UserResponse result = userManagementService.updateUserStatus(
                "user-1", true, "admin-1"
        );

        assertEquals("Updated Manager", result.name());
        assertEquals("updated@test.com", result.email());
        assertTrue(result.active());
    }
}