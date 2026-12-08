package com.medisync.dto;

import com.medisync.enums.ProposalStatus;
import jakarta.validation.constraints.NotNull;

public record ProposalDecisionRequest(@NotNull ProposalStatus status) {}
