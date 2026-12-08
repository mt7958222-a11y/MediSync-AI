package com.medisync.controller;

import com.medisync.dto.RegisterRequest;
import com.medisync.dto.UserResponse;
import com.medisync.entity.User;
import com.medisync.security.AuthUser;
import com.medisync.service.AuthService;
import com.medisync.service.UserManagementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class UserManagementController {

    private final UserManagementService userManagementService;
    private final AuthService authService;

    @GetMapping
    public List<UserResponse> getAllUsers() {
        return userManagementService.getAllUsers();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createUser(
            @Valid @RequestBody RegisterRequest request
    ) {
        User user = authService.register(request);

        return new UserResponse(
        user.getId(),
        user.getName(),
        user.getEmail(),
        user.getRole(),
        user.getHospitalId(),
        user.getCreatedAt(),
        user.isActive()
);
    }

    @PatchMapping("/{id}/status")
    public UserResponse updateStatus(
            @PathVariable String id,
            @RequestParam boolean active,
            @AuthenticationPrincipal AuthUser currentUser
    ) {
        return userManagementService.updateUserStatus(
                id,
                active,
                currentUser.id()
        );
    }
}