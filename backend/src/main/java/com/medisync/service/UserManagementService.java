package com.medisync.service;

import com.medisync.dto.UserResponse;
import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserManagementService {

    private final UserRepository users;

    public List<UserResponse> getAllUsers() {
        return users.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public UserResponse updateUserStatus(
            String userId,
            boolean active,
            String currentUserId
    ) {
        User user = users.findById(userId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found")
                );

        if (!active && userId.equals(currentUserId)) {
            throw new InvalidInventoryOperationException(
                    "You cannot deactivate your own account"
            );
        }

        if (!active && user.getRole() == UserRole.ADMIN && user.isActive()) {
            long activeAdmins = users.findAll()
                    .stream()
                    .filter(u -> u.getRole() == UserRole.ADMIN && u.isActive())
                    .count();

            if (activeAdmins <= 1) {
                throw new InvalidInventoryOperationException(
                        "Cannot deactivate the last active administrator"
                );
            }
        }

        user.setActive(active);
        User saved = users.save(user);

        return toResponse(saved);
    }

    private UserResponse toResponse(User user) {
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
    }
