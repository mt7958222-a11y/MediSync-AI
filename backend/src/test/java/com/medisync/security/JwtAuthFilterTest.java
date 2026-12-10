package com.medisync.security;

import com.medisync.entity.User;
import com.medisync.enums.UserRole;
import com.medisync.repository.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class JwtAuthFilterTest {

    private final JwtService jwt = mock(JwtService.class);
    private final UserRepository users = mock(UserRepository.class);

    private final JwtAuthFilter filter =
            new JwtAuthFilter(jwt, users);

    private final HttpServletRequest request =
            mock(HttpServletRequest.class);

    private final HttpServletResponse response =
            mock(HttpServletResponse.class);

    private final FilterChain chain = mock(FilterChain.class);

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void executeFilter() throws Exception {
        filter.doFilterInternal(request, response, chain);
    }

    @Test
    void shouldContinueWhenAuthorizationHeaderIsMissing()
            throws Exception {

        when(request.getHeader("Authorization")).thenReturn(null);

        executeFilter();

        verify(chain).doFilter(request, response);
        verifyNoInteractions(jwt);
        verifyNoInteractions(users);
    }

    @Test
    void shouldContinueWhenAuthorizationHeaderIsInvalid()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Basic abc123");

        executeFilter();

        verify(chain).doFilter(request, response);
        verifyNoInteractions(jwt);
        verifyNoInteractions(users);
    }

    @Test
    void shouldAuthenticateActiveUserWithValidToken()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer valid-token");

        when(jwt.parse("valid-token"))
                .thenReturn(new AuthUser(
                        "u1", "admin@test.com",
                        UserRole.ADMIN, "h1"));

        User user = User.builder()
                .id("u1")
                .email("admin@test.com")
                .role(UserRole.ADMIN)
                .hospitalId("h1")
                .active(true)
                .build();

        when(users.findById("u1"))
                .thenReturn(Optional.of(user));

        executeFilter();

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        assertNotNull(authentication);
        assertTrue(authentication.isAuthenticated());

        AuthUser principal =
                assertInstanceOf(AuthUser.class,
                        authentication.getPrincipal());

        assertEquals("u1", principal.id());
        assertEquals("admin@test.com", principal.email());
        assertEquals(UserRole.ADMIN, principal.role());
        assertEquals("h1", principal.hospitalId());

        assertTrue(authentication.getAuthorities()
                .stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN")));

        verify(chain).doFilter(request, response);
    }

    @Test
    void shouldAuthenticateUserWhenActiveFlagIsNull()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer valid-token");

        when(jwt.parse("valid-token"))
                .thenReturn(new AuthUser(
                        "u2", "pharmacist@test.com",
                        UserRole.PHARMACIST, "h2"));

        User user = User.builder()
                .id("u2")
                .email("pharmacist@test.com")
                .role(UserRole.PHARMACIST)
                .hospitalId("h2")
                .active(null)
                .build();

        when(users.findById("u2"))
                .thenReturn(Optional.of(user));

        executeFilter();

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        assertNotNull(authentication);
        assertTrue(authentication.isAuthenticated());

        verify(chain).doFilter(request, response);
    }

    @Test
    void shouldRejectTokenWithNullUserId()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer valid-token");

        when(jwt.parse("valid-token"))
                .thenReturn(new AuthUser(
                        null, "user@test.com",
                        UserRole.ADMIN, "h1"));

        executeFilter();

        assertNull(SecurityContextHolder.getContext()
                .getAuthentication());

        verifyNoInteractions(users);
        verify(chain).doFilter(request, response);
    }

    @Test
    void shouldRejectTokenWithBlankUserId()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer valid-token");

        when(jwt.parse("valid-token"))
                .thenReturn(new AuthUser(
                        "  ", "user@test.com",
                        UserRole.ADMIN, "h1"));

        executeFilter();

        assertNull(SecurityContextHolder.getContext()
                .getAuthentication());

        verifyNoInteractions(users);
        verify(chain).doFilter(request, response);
    }

    @Test
    void shouldRejectWhenUserDoesNotExist()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer valid-token");

        when(jwt.parse("valid-token"))
                .thenReturn(new AuthUser(
                        "missing", "user@test.com",
                        UserRole.ADMIN, "h1"));

        when(users.findById("missing"))
                .thenReturn(Optional.empty());

        executeFilter();

        assertNull(SecurityContextHolder.getContext()
                .getAuthentication());

        verify(chain).doFilter(request, response);
    }

    @Test
    void shouldRejectInactiveUser()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer valid-token");

        when(jwt.parse("valid-token"))
                .thenReturn(new AuthUser(
                        "u3", "inactive@test.com",
                        UserRole.PHARMACIST, "h1"));

        User user = User.builder()
                .id("u3")
                .email("inactive@test.com")
                .role(UserRole.PHARMACIST)
                .active(false)
                .build();

        when(users.findById("u3"))
                .thenReturn(Optional.of(user));

        executeFilter();

        assertNull(SecurityContextHolder.getContext()
                .getAuthentication());

        verify(chain).doFilter(request, response);
    }

    @Test
    void shouldClearContextWhenJwtParsingThrowsException()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer invalid-token");

        when(jwt.parse("invalid-token"))
                .thenThrow(new JwtException("Invalid token"));

        executeFilter();

        assertNull(SecurityContextHolder.getContext()
                .getAuthentication());

        verify(chain).doFilter(request, response);
        verifyNoInteractions(users);
    }

    @Test
    void shouldClearContextWhenJwtParsingThrowsIllegalArgumentException()
            throws Exception {

        when(request.getHeader("Authorization"))
                .thenReturn("Bearer invalid-token");

        when(jwt.parse("invalid-token"))
                .thenThrow(new IllegalArgumentException("Invalid argument"));

        executeFilter();

        assertNull(SecurityContextHolder.getContext()
                .getAuthentication());

        verify(chain).doFilter(request, response);
        verifyNoInteractions(users);
    }
}
