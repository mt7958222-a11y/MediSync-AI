package com.medisync.service;

import com.medisync.enums.UserRole;
import com.medisync.security.AuthUser;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import java.util.Objects;
import java.util.Set;

/** Facility-level access checks. Admins see everything; others only their own facility. */
@Service
public class AccessService {

    public AuthUser current() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof AuthUser u)) throw new AccessDeniedException("Not authenticated");
        return u;
    }

    public boolean isAdmin() { return current().role() == UserRole.ADMIN; }

    public void assertHospitalAccess(String hospitalId) {
        AuthUser u = current();
        if (u.role() != UserRole.ADMIN && !Objects.equals(u.hospitalId(), hospitalId)) {
            throw new AccessDeniedException("You do not have access to this facility");
        }
    }

    /** Returns null when the user may see all facilities. */
    public Set<String> visibleHospitalIds() {
        AuthUser u = current();
        if (u.role() == UserRole.ADMIN) return null;
        return u.hospitalId() == null ? Set.of() : Set.of(u.hospitalId());
    }

    /** Resolves the facility scope for a query: an explicit facility (access-checked) or everything the user may see. */
    public Set<String> scope(String requestedHospitalId) {
        if (requestedHospitalId != null && !requestedHospitalId.isBlank()) {
            assertHospitalAccess(requestedHospitalId);
            return Set.of(requestedHospitalId);
        }
        return visibleHospitalIds();
    }
}
