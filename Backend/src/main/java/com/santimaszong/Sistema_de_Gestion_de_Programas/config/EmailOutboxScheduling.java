package com.santimaszong.Sistema_de_Gestion_de_Programas.config;

import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox.EmailOutboxDispatcher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@Profile("!ci & !dast & !dev-local")
@ConditionalOnProperty(prefix = "app.email-outbox", name = "dispatch-enabled", havingValue = "true", matchIfMissing = true)
public class EmailOutboxScheduling {
    private static final Logger log = LoggerFactory.getLogger(EmailOutboxScheduling.class);
    private final EmailOutboxDispatcher dispatcher;

    public EmailOutboxScheduling(EmailOutboxDispatcher dispatcher) { this.dispatcher = dispatcher; }

    @Scheduled(fixedDelayString = "${app.email-outbox.poll-delay:PT10S}")
    public void dispatch() {
        try { dispatcher.dispatchBatch(); }
        catch (RuntimeException ex) { log.error("Outbox result=DISPATCH_FAILED; se retomará en el próximo ciclo"); }
    }
}
