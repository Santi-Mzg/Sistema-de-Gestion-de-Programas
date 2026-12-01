package com.santimaszong.Sistema_de_Gestion_de_Programas.repositories;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.EmailOutboxEntity;
import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface EmailOutboxRepository extends JpaRepository<EmailOutboxEntity, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
    @Query("""
        select e from EmailOutboxEntity e
        where e.expiresAt > :now and
          ((e.status = com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus.PENDING and e.nextAttemptAt <= :now)
          or (e.status = com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus.PROCESSING and e.lockedUntil <= :now))
        order by e.nextAttemptAt, e.createdAt, e.id
        """)
    List<EmailOutboxEntity> findReady(@Param("now") Instant now, Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from EmailOutboxEntity e where e.id = :id")
    Optional<EmailOutboxEntity> findLocked(@Param("id") String id);

    @Modifying
    @Query("""
        update EmailOutboxEntity e set e.status = com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus.EXPIRED,
          e.encryptedHtml = null, e.leaseId = null, e.lockedUntil = null, e.completedAt = :now, e.lastErrorCode = 'EXPIRED'
        where e.expiresAt <= :now and
          (e.status = com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus.PENDING
          or (e.status = com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus.PROCESSING and e.lockedUntil <= :now))
        """)
    int expire(@Param("now") Instant now);

    @Modifying
    @Query("delete from EmailOutboxEntity e where e.completedAt < :before")
    int deleteCompletedBefore(@Param("before") Instant before);
}
