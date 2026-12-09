package com.medisync.security;

import com.medisync.entity.User;
import com.medisync.repository.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwt;
    private final UserRepository users;

    @Override
    protected void doFilterInternal(
            HttpServletRequest req,
            HttpServletResponse res,
            FilterChain chain
    ) throws ServletException, IOException {

        String header = req.getHeader("Authorization");

        if (header == null || !header.startsWith("Bearer ")) {

            log.warn("JWT authentication failed: Authorization header missing or invalid");

            chain.doFilter(req, res);
            return;
        }

        String token = header.substring(7);

        try {

            // Validate JWT token
            AuthUser tokenUser = jwt.parse(token);

            if (tokenUser.id() == null || tokenUser.id().isBlank()) {
                log.error("JWT authentication failed: User ID missing in token");
                SecurityContextHolder.clearContext();

                chain.doFilter(req, res);
                return;
            }

            // Find user in MongoDB
            User user = users.findById(tokenUser.id())
                    .filter(User::isActive)
                    .orElse(null);

            if (user == null) {

                log.error("JWT authentication failed: User not found or inactive");

                SecurityContextHolder.clearContext();

            } else {

                AuthUser authUser = new AuthUser(
                        user.getId(),
                        user.getEmail(),
                        user.getRole(),
                        user.getHospitalId()
                );

                var authentication =
                        new UsernamePasswordAuthenticationToken(
                                authUser,
                                null,
                                List.of(
                                        new SimpleGrantedAuthority(
                                                "ROLE_" + user.getRole().name()
                                        )
                                )
                        );

                SecurityContextHolder.getContext()
                        .setAuthentication(authentication);

                log.info("JWT authentication successful for user ID: {}",
                        user.getId());
            }

        } catch (JwtException | IllegalArgumentException e) {

            log.error("JWT validation failed: {} - {}",
                    e.getClass().getSimpleName(),
                    e.getMessage());

            SecurityContextHolder.clearContext();
        }

        chain.doFilter(req, res);
    }
}