package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.EmailOutboxEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.EmailOutboxRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Transacciones cortas de la cola. Nunca se mantiene un bloqueo durante la llamada al proveedor. */
@Service
@Transactional(propagation = Propagation.REQUIRES_NEW)
public class EmailOutboxStore {
    private final EmailOutboxRepository repository;
    private final EmailOutboxProperties properties;
    private final Clock clock;

    public EmailOutboxStore(EmailOutboxRepository repository, EmailOutboxProperties properties,
                            @Qualifier("emailOutboxClock") Clock clock) {
        this.repository = repository;
        this.properties = properties;
        this.clock = clock;
    }

    public record Claim(String id, String leaseId, String recipient, String subject,
                        String encryptedHtml, Instant expiresAt, int attempts) {}

    public void maintain() {
        Instant now = clock.instant();
        repository.expire(now);
        repository.deleteCompletedBefore(now.minus(properties.retention()));
    }

    public Optional<Claim> claimNext() {
        Instant now = clock.instant();
        for (int i = 0; i < properties.batchSize(); i++) {
            var candidates = repository.findReady(now, PageRequest.of(0, 1));
            if (candidates.isEmpty()) return Optional.empty();
            EmailOutboxEntity entry = candidates.getFirst();
            if (entry.getAttempts() >= properties.maxAttempts()) {
                complete(entry, EmailOutboxStatus.FAILED, now, "MAX_ATTEMPTS");
                continue;
            }
            entry.setStatus(EmailOutboxStatus.PROCESSING);
            entry.setAttempts(entry.getAttempts() + 1);
            entry.setLeaseId(UUID.randomUUID().toString());
            entry.setLockedUntil(now.plus(properties.leaseDuration()));
            return Optional.of(new Claim(entry.getId(), entry.getLeaseId(), entry.getRecipient(), entry.getSubject(),
                    entry.getEncryptedHtml(), entry.getExpiresAt(), entry.getAttempts()));
        }
        return Optional.empty();
    }

    public boolean sent(Claim claim) {
        return repository.findLocked(claim.id()).filter(entry -> owns(entry, claim)).map(entry -> {
            complete(entry, EmailOutboxStatus.SENT, clock.instant(), null);
            return true;
        }).orElse(false);
    }

    public boolean failed(Claim claim, boolean retryable, String code) {
        return repository.findLocked(claim.id()).filter(entry -> owns(entry, claim)).map(entry -> {
            Instant now = clock.instant();
            Instant next = now.plus(properties.retryDelay(entry.getAttempts()));
            if (!now.isBefore(entry.getExpiresAt()) || (retryable && !next.isBefore(entry.getExpiresAt()))) {
                complete(entry, EmailOutboxStatus.EXPIRED, now, "EXPIRED");
            } else if (!retryable || entry.getAttempts() >= properties.maxAttempts()) {
                complete(entry, EmailOutboxStatus.FAILED, now, code);
            } else {
                entry.setStatus(EmailOutboxStatus.PENDING);
                entry.setNextAttemptAt(next);
                entry.setLastErrorCode(code);
                entry.setLeaseId(null);
                entry.setLockedUntil(null);
            }
            return true;
        }).orElse(false);
    }

    private boolean owns(EmailOutboxEntity entry, Claim claim) {
        return entry.getStatus() == EmailOutboxStatus.PROCESSING && claim.leaseId().equals(entry.getLeaseId());
    }

    private void complete(EmailOutboxEntity entry, EmailOutboxStatus status, Instant now, String code) {
        entry.setStatus(status);
        entry.setCompletedAt(now);
        entry.setEncryptedHtml(null);
        entry.setLeaseId(null);
        entry.setLockedUntil(null);
        entry.setLastErrorCode(code);
    }
}
