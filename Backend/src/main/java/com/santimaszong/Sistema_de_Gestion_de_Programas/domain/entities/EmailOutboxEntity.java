package com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.Instant;

/** Snapshot de un correo. No tiene FK al programa: su eliminación no debe borrar un envío pendiente. */
@Entity
@Getter
@Setter
@Table(name = "email_outbox", indexes = {
        @Index(name = "idx_email_outbox_due", columnList = "status,next_attempt_at,created_at"),
        @Index(name = "idx_email_outbox_lease", columnList = "status,locked_until"),
        @Index(name = "idx_email_outbox_retention", columnList = "completed_at")
})
public class EmailOutboxEntity {
    @Id @Column(length = 36) private String id;
    @Column(nullable = false, length = 320) private String recipient;
    @Column(nullable = false, length = 500) private String subject;
    @Column(name = "encrypted_html", columnDefinition = "TEXT") private String encryptedHtml;
    @Enumerated(EnumType.STRING) @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16) private EmailOutboxStatus status;
    @Column(nullable = false) private int attempts;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "expires_at", nullable = false) private Instant expiresAt;
    @Column(name = "next_attempt_at", nullable = false) private Instant nextAttemptAt;
    @Column(name = "lease_id", length = 36) private String leaseId;
    @Column(name = "locked_until") private Instant lockedUntil;
    @Column(name = "completed_at") private Instant completedAt;
    @Column(name = "last_error_code", length = 40) private String lastErrorCode;
}
