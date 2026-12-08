package com.medisync.security;

import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey key;
    private final long expirationMinutes;

    public JwtService(@Value("${medisync.jwt.secret}") String secret,
                      @Value("${medisync.jwt.expiration-minutes:480}") long expirationMinutes) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMinutes = expirationMinutes;
    }

    public String generate(User u) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
                .subject(u.getId())
                .claim("email", u.getEmail())
                .claim("role", u.getRole().name())
                .claim("hospitalId", u.getHospitalId())
                .issuedAt(new Date(now))
                .expiration(new Date(now + expirationMinutes * 60_000))
                .signWith(key)
                .compact();
    }

    /** Throws io.jsonwebtoken.JwtException if the token is invalid or expired. */
    public AuthUser parse(String token) {
        Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        return new AuthUser(c.getSubject(), c.get("email", String.class),
                UserRole.valueOf(c.get("role", String.class)), c.get("hospitalId", String.class));
    }
}
