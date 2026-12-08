package com.medisync.dto;

import com.medisync.enums.UserRole;
import java.time.Instant;

public record UserResponse(
        String id,
        String name,
        String email,
        UserRole role,
        String hospitalId,
        Instant createdAt,
        boolean active
) {}