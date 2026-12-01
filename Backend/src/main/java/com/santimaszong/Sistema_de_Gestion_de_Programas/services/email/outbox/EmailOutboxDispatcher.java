package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox;

import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailDeliveryException;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;

@Service
@Transactional(propagation = Propagation.NOT_SUPPORTED)
public class EmailOutboxDispatcher {
    private static final Logger log = LoggerFactory.getLogger(EmailOutboxDispatcher.class);
    private final EmailOutboxStore store;
    private final EmailOutboxCipher cipher;
    private final EmailSender sender;
    private final EmailOutboxProperties properties;
    private final Clock clock;

    public EmailOutboxDispatcher(EmailOutboxStore store, EmailOutboxCipher cipher, EmailSender sender,
                                 EmailOutboxProperties properties, @Qualifier("emailOutboxClock") Clock clock) {
        this.store = store;
        this.cipher = cipher;
        this.sender = sender;
        this.properties = properties;
        this.clock = clock;
    }

    public void dispatchBatch() {
        store.maintain();
        for (int i = 0; i < properties.batchSize() && dispatchOne(); i++) { /* lote acotado */ }
    }

    public boolean dispatchOne() {
        var pending = store.claimNext();
        if (pending.isEmpty()) return false;
        var claim = pending.get();
        if (!clock.instant().isBefore(claim.expiresAt())) {
            store.failed(claim, false, "EXPIRED");
            return true;
        }
        final String html;
        try {
            html = cipher.decrypt(claim.id(), claim.recipient(), claim.subject(), claim.encryptedHtml());
        } catch (IllegalArgumentException ex) {
            store.failed(claim, false, "PAYLOAD_INVALID");
            log.warn("Outbox id={} attempt={} result=PAYLOAD_INVALID", claim.id(), claim.attempts());
            return true;
        }
        try {
            sender.sendHtmlEmail(claim.recipient(), claim.subject(), html, "silabus-outbox/" + claim.id());
        } catch (EmailDeliveryException ex) {
            store.failed(claim, ex.isRetryable(), ex.getCode());
            log.warn("Outbox id={} attempt={} result={}", claim.id(), claim.attempts(), ex.getCode());
            return true;
        } catch (RuntimeException ex) {
            // Nunca persistir ni registrar el mensaje del proveedor: puede incluir destinatarios o tokens.
            store.failed(claim, true, "PROVIDER_UNAVAILABLE");
            log.warn("Outbox id={} attempt={} result=PROVIDER_UNAVAILABLE", claim.id(), claim.attempts());
            return true;
        }
        // Si falla este commit, la reserva vence y se reintenta con la misma clave de idempotencia.
        boolean acknowledged = store.sent(claim);
        log.info("Outbox id={} attempt={} result={}", claim.id(), claim.attempts(), acknowledged ? "SENT" : "LEASE_CHANGED");
        return true;
    }
}
