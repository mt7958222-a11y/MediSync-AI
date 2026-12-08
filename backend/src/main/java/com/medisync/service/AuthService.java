package com.medisync.service;

import com.medisync.dto.LoginRequest;
import com.medisync.dto.LoginResponse;
import com.medisync.dto.RegisterRequest;
import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.UserRepository;
import com.medisync.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository users;
    private final HospitalRepository hospitals;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public LoginResponse login(LoginRequest r) {

        User u = users.findByEmail(
                r.email().trim().toLowerCase()
        ).orElseThrow(() ->
                new BadCredentialsException("bad credentials")
        );

        if (!u.isActive()) {
            throw new BadCredentialsException("Account is deactivated");
        }

        if (!encoder.matches(r.password(), u.getPasswordHash())) {
            throw new BadCredentialsException("bad credentials");
        }

        return new LoginResponse(
                jwt.generate(u),
                u.getName(),
                u.getRole(),
                u.getHospitalId()
        );
    }

    public User register(RegisterRequest r) {

        String email = r.email().trim().toLowerCase();

        if (users.findByEmail(email).isPresent()) {
            throw new InvalidInventoryOperationException(
                    "Email is already registered"
            );
        }

        if (r.role() != UserRole.ADMIN) {

            if (r.hospitalId() == null) {
                throw new InvalidInventoryOperationException(
                        "hospitalId is required for facility users"
                );
            }

            hospitals.findById(r.hospitalId())
                    .orElseThrow(() ->
                            new ResourceNotFoundException("Facility not found")
                    );
        }

        User u = User.builder()
                .name(r.name())
                .email(email)
                .passwordHash(encoder.encode(r.password()))
                .role(r.role())
                .hospitalId(
                        r.role() == UserRole.ADMIN ? null : r.hospitalId()
                )
                .createdAt(Instant.now())
                .active(true)
                .build();

        return users.save(u);
    }
}