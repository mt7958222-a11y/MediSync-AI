package com.medisync.config;

import com.medisync.repository.UserRepository;
import com.medisync.security.JwtAuthFilter;
import com.medisync.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = SecurityConfigTest.TestController.class)
@Import({
    SecurityConfig.class,
    JwtAuthFilter.class,
    SecurityConfigTest.TestController.class
})
class SecurityConfigTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private FilterChainProxy filterChainProxy;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private UserRepository userRepository;

    @Test
    void healthEndpointShouldBePublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(content().string("healthy"));
    }

    @Test
    void loginEndpointShouldBePublic() throws Exception {
        mockMvc.perform(get("/api/auth/login"))
                .andExpect(status().isOk())
                .andExpect(content().string("login"));
    }

    @Test
    void protectedEndpointShouldRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/protected"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void optionsRequestsShouldBePermitted() throws Exception {
        mockMvc.perform(options("/api/protected"))
                .andExpect(status().isOk());
    }

    @Test
    void passwordEncoderShouldUseBcrypt() {
        String rawPassword = "TestPassword123!";
        String encodedPassword = passwordEncoder.encode(rawPassword);

        assertNotEquals(rawPassword, encodedPassword);
        assertTrue(passwordEncoder.matches(rawPassword, encodedPassword));
        assertFalse(passwordEncoder.matches("WrongPassword", encodedPassword));
    }

    @Test
    void jwtAuthFilterShouldBeRegisteredInSecurityChain() {
        boolean filterPresent = filterChainProxy.getFilters("/api/protected")
                .stream()
                .anyMatch(JwtAuthFilter.class::isInstance);

        assertTrue(filterPresent);
    }

    @Test
    void csrfShouldBeDisabled() throws Exception {
        mockMvc.perform(post("/api/protected"))
                .andExpect(status().isUnauthorized());
    }

    @RestController
    static class TestController {

        @GetMapping("/api/health")
        String health() {
            return "healthy";
        }

        @GetMapping("/api/auth/login")
        String login() {
            return "login";
        }

        @GetMapping("/api/protected")
        String protectedEndpoint() {
            return "protected";
        }
    }
}