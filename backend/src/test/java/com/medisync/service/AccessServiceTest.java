package com.medisync.service;

import com.medisync.enums.UserRole;
import com.medisync.security.AuthUser;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class AccessServiceTest {

    private final AccessService accessService = new AccessService();

    private static final String HOSPITAL_ID = "hospital-123";
    private static final String OTHER_HOSPITAL_ID = "hospital-456";

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private void authenticate(UserRole role, String hospitalId) {
        AuthUser user = new AuthUser(
                "user-123",
                "test@medisync.com",
                role,
                hospitalId
        );

        var authentication = new UsernamePasswordAuthenticationToken(
                user,
                null
        );

        SecurityContextHolder.getContext()
                .setAuthentication(authentication);
    }

    @Test
    void currentShouldReturnAuthenticatedUser() {
        authenticate(UserRole.ADMIN, null);

        AuthUser result = accessService.current();

        assertNotNull(result);
        assertEquals("user-123", result.id());
        assertEquals("test@medisync.com", result.email());
        assertEquals(UserRole.ADMIN, result.role());
    }

    @Test
    void currentShouldThrowWhenAuthenticationIsMissing() {
        SecurityContextHolder.clearContext();

        assertThrows(
                AccessDeniedException.class,
                () -> accessService.current()
        );
    }

    @Test
    void currentShouldThrowWhenPrincipalIsNotAuthUser() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "invalid-user",
                null
        );

        SecurityContextHolder.getContext()
                .setAuthentication(authentication);

        assertThrows(
                AccessDeniedException.class,
                () -> accessService.current()
        );
    }

    @Test
    void isAdminShouldReturnTrueForAdmin() {
        authenticate(UserRole.ADMIN, null);

        assertTrue(accessService.isAdmin());
    }

    @Test
    void isAdminShouldReturnFalseForFacilityManager() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        assertFalse(accessService.isAdmin());
    }

    @Test
    void assertHospitalAccessShouldAllowAdminForAnyHospital() {
        authenticate(UserRole.ADMIN, null);

        assertDoesNotThrow(
                () -> accessService.assertHospitalAccess(OTHER_HOSPITAL_ID)
        );
    }

    @Test
    void assertHospitalAccessShouldAllowUserForOwnHospital() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        assertDoesNotThrow(
                () -> accessService.assertHospitalAccess(HOSPITAL_ID)
        );
    }

    @Test
    void assertHospitalAccessShouldDenyUserForDifferentHospital() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> accessService.assertHospitalAccess(OTHER_HOSPITAL_ID)
        );

        assertEquals(
                "You do not have access to this facility",
                exception.getMessage()
        );
    }

    @Test
    void visibleHospitalIdsShouldReturnNullForAdmin() {
        authenticate(UserRole.ADMIN, null);

        assertNull(accessService.visibleHospitalIds());
    }

    @Test
    void visibleHospitalIdsShouldReturnOwnHospitalForFacilityManager() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        assertEquals(
                Set.of(HOSPITAL_ID),
                accessService.visibleHospitalIds()
        );
    }

    @Test
    void visibleHospitalIdsShouldReturnEmptySetWhenHospitalIdIsNull() {
        authenticate(UserRole.PHARMACIST, null);

        assertEquals(
                Set.of(),
                accessService.visibleHospitalIds()
        );
    }

    @Test
    void scopeShouldReturnRequestedHospitalAfterAccessCheck() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        assertEquals(
                Set.of(HOSPITAL_ID),
                accessService.scope(HOSPITAL_ID)
        );
    }

    @Test
    void scopeShouldReturnVisibleHospitalIdsWhenNoHospitalRequested() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        assertEquals(
                Set.of(HOSPITAL_ID),
                accessService.scope(null)
        );
    }

    @Test
    void scopeShouldReturnNullForAdminWhenNoHospitalRequested() {
        authenticate(UserRole.ADMIN, null);

        assertNull(accessService.scope(null));
    }

    @Test
    void scopeShouldDenyAccessToDifferentHospital() {
        authenticate(UserRole.PHARMACIST, HOSPITAL_ID);

        assertThrows(
                AccessDeniedException.class,
                () -> accessService.scope(OTHER_HOSPITAL_ID)
        );
    }

    @Test
    void scopeShouldTreatBlankHospitalIdAsNoExplicitRequest() {
        authenticate(UserRole.FACILITY_MANAGER, HOSPITAL_ID);

        assertEquals(
                Set.of(HOSPITAL_ID),
                accessService.scope("   ")
        );
    }
}