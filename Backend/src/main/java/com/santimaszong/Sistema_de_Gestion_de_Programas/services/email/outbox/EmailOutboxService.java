package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.EmailOutboxEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EmailOutboxStatus;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.EmailOutboxRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

@Service
public class EmailOutboxService {
    private final EmailOutboxRepository repository;
    private final EmailOutboxCipher cipher;
    private final EmailOutboxProperties properties;
    private final Clock clock;

    public EmailOutboxService(EmailOutboxRepository repository, EmailOutboxCipher cipher, EmailOutboxProperties properties,
                              @Qualifier("emailOutboxClock") Clock clock) {
        this.repository = repository; this.cipher = cipher; this.properties = properties; this.clock = clock;
    }

    @Transactional
    public void enqueue(String to, String subject, String html) { save(to, subject, html, properties.messageTtl()); }

    @Transactional
    public void enqueueAccessLink(String to, String subject, String html) { save(to, subject, html, properties.accessLinkTtl()); }

    private void save(String to, String subject, String html, Duration ttl) {
        if (to == null || to.isBlank() || to.length() > 320 || subject == null || subject.isBlank()
                || subject.length() > 500 || html == null) throw new IllegalArgumentException("Correo pendiente inválido");
        EmailOutboxEntity entry = new EmailOutboxEntity();
        entry.setId(UUID.randomUUID().toString()); entry.setRecipient(to); entry.setSubject(subject);
        entry.setEncryptedHtml(cipher.encrypt(entry.getId(), to, subject, html));
        entry.setStatus(EmailOutboxStatus.PENDING); entry.setCreatedAt(clock.instant());
        entry.setNextAttemptAt(entry.getCreatedAt()); entry.setExpiresAt(entry.getCreatedAt().plus(ttl));
        repository.save(entry);
    }
}
