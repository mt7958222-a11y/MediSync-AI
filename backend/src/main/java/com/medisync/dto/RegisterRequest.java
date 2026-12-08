package com.medisync.dto;

import com.medisync.enums.UserRole;
import jakarta.validation.constraints.*;

public record RegisterRequest(
        @NotBlank String name,
        @NotBlank @Email String email,
        @NotBlank @Size(min = 8) String password,
        @NotNull UserRole role,
        String hospitalId) {}
