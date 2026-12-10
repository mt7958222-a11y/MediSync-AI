package com.medisync.security;

import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String SECRET =
            "this-is-a-very-long-secret-key-for-testing-jwt-service";

    @Test
    void generateAndParseShouldReturnCorrectUserDetails() {
        JwtService jwtService = new JwtService(SECRET, 480);

        User user = User.builder()
                .id("user-123")
                .name("Test User")
                .email("test@medisync.com")
                .role(UserRole.ADMIN)
                .hospitalId("hospital-456")
                .build();

        String token = jwtService.generate(user);
        AuthUser authUser = jwtService.parse(token);

        assertNotNull(token);
        assertEquals("user-123", authUser.id());
        assertEquals("test@medisync.com", authUser.email());
        assertEquals(UserRole.ADMIN, authUser.role());
        assertEquals("hospital-456", authUser.hospitalId());
    }

    @Test
    void generateShouldCreateDifferentTokensForDifferentUsers() {
        JwtService jwtService = new JwtService(SECRET, 480);

        User user1 = User.builder()
                .id("user-1").email("user1@test.com")
                .role(UserRole.ADMIN).hospitalId("hospital-1").build();

        User user2 = User.builder()
                .id("user-2").email("user2@test.com")
                .role(UserRole.PHARMACIST).hospitalId("hospital-2").build();

        String token1 = jwtService.generate(user1);
        String token2 = jwtService.generate(user2);

        assertNotEquals(token1, token2);
        assertEquals("user-1", jwtService.parse(token1).id());
        assertEquals("user-2", jwtService.parse(token2).id());
    }

    @Test
    void parseShouldRejectInvalidToken() {
        JwtService jwtService = new JwtService(SECRET, 480);

        assertThrows(JwtException.class,
                () -> jwtService.parse("this.is.not.a.valid.jwt"));
    }

    @Test
    void parseShouldRejectTamperedToken() {
        JwtService jwtService = new JwtService(SECRET, 480);

        User user = User.builder()
                .id("user-123").email("test@medisync.com")
                .role(UserRole.ADMIN).hospitalId("hospital-456").build();

        String token = jwtService.generate(user);

        assertThrows(JwtException.class,
                () -> jwtService.parse(token + "tampered"));
    }

    @Test
    void parseShouldRejectExpiredToken() {
        JwtService jwtService = new JwtService(SECRET, -1);

        User user = User.builder()
                .id("expired-user").email("expired@test.com")
                .role(UserRole.PHARMACIST).hospitalId("hospital-789").build();

        String expiredToken = jwtService.generate(user);

        assertThrows(JwtException.class,
                () -> jwtService.parse(expiredToken));
    }
}
