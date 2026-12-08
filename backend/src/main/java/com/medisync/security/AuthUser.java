package com.medisync.security;

import com.medisync.enums.UserRole;

/** Authenticated principal carried in the security context (built from the JWT). */
public record AuthUser(String id, String email, UserRole role, String hospitalId) {}
