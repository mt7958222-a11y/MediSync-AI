package com.medisync.dto;

import com.medisync.enums.UserRole;

public record LoginResponse(String token, String name, UserRole role, String hospitalId) {}
