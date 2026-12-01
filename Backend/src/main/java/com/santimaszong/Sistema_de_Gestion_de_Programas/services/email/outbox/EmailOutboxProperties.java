package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import java.time.Duration;

@ConfigurationProperties("app.email-outbox")
public record EmailOutboxProperties(
        @DefaultValue("8") int maxAttempts,
        @DefaultValue("10") int batchSize,
        @DefaultValue("PT5M") Duration leaseDuration,
        @DefaultValue("PT1M") Duration initialDelay,
        @DefaultValue("PT1H") Duration maxDelay,
        @DefaultValue("PT23H") Duration messageTtl,
        @DefaultValue("PT55M") Duration accessLinkTtl,
        @DefaultValue("P7D") Duration retention) {
    public EmailOutboxProperties {
        if (maxAttempts < 1 || maxAttempts > 32 || batchSize < 1 || batchSize > 100)
            throw new IllegalArgumentException("Límites de outbox inválidos");
        for (Duration d : new Duration[]{leaseDuration, initialDelay, maxDelay, messageTtl, accessLinkTtl, retention})
            if (d == null || d.isZero() || d.isNegative()) throw new IllegalArgumentException("Duración de outbox inválida");
        if (messageTtl.compareTo(Duration.ofHours(23)) > 0 || accessLinkTtl.compareTo(Duration.ofMinutes(55)) > 0
                || initialDelay.compareTo(maxDelay) > 0 || maxDelay.compareTo(messageTtl) > 0)
            throw new IllegalArgumentException("La ventana de outbox excede los límites de idempotencia o del enlace");
    }

    public Duration retryDelay(int attempts) {
        Duration delay = initialDelay;
        for (int i = 1; i < attempts && delay.compareTo(maxDelay) < 0; i++) {
            delay = delay.multipliedBy(2);
            if (delay.compareTo(maxDelay) > 0) delay = maxDelay;
        }
        return delay;
    }
}
