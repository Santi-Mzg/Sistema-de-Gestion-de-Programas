package com.santimaszong.Sistema_de_Gestion_de_Programas.config;

import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox.EmailOutboxDispatcher;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class EmailOutboxSchedulingTest {
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withBean(EmailOutboxDispatcher.class, () -> mock(EmailOutboxDispatcher.class))
            .withUserConfiguration(EmailOutboxScheduling.class);

    @Test void perfilesSinteticosNoProgramanEnviosAunqueSePidaActivarlos() {
        for (String profile : new String[]{"ci", "dast", "dev-local"}) {
            runner.withPropertyValues("spring.profiles.active=" + profile, "app.email-outbox.dispatch-enabled=true")
                    .run(context -> {
                        assertThat(context).hasNotFailed().doesNotHaveBean(EmailOutboxScheduling.class);
                        verifyNoInteractions(context.getBean(EmailOutboxDispatcher.class));
                    });
        }
    }

    @Test void mantenimientoPuedeDesactivarWorkerEnProduccion() {
        runner.withPropertyValues("spring.profiles.active=prod", "app.email-outbox.dispatch-enabled=false").run(context -> {
            assertThat(context).hasNotFailed().doesNotHaveBean(EmailOutboxScheduling.class);
            verifyNoInteractions(context.getBean(EmailOutboxDispatcher.class));
        });
    }

    @Test void produccionActivaWorkerPorDefectoConProveedorSimuladoEnEstaPrueba() {
        runner.withPropertyValues("spring.profiles.active=prod")
                .run(context -> assertThat(context).hasNotFailed().hasSingleBean(EmailOutboxScheduling.class));
    }
}
