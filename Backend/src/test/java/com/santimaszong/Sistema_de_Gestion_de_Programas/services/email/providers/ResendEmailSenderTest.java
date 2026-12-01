package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.providers;

import com.resend.Resend;
import com.resend.core.exception.ResendException;
import com.resend.core.net.RequestOptions;
import com.resend.services.emails.Emails;
import com.resend.services.emails.model.CreateEmailOptions;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailDeliveryException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ResendEmailSenderTest {
    private final Resend resend = mock(Resend.class);
    private final Emails emails = mock(Emails.class);
    private final ResendEmailSender sender = new ResendEmailSender(resend, "sistema@example.invalid");

    @Test void propagaClaveIdempotenteAlSdkSinUsarLaRed() throws Exception {
        when(resend.emails()).thenReturn(emails);
        sender.sendHtmlEmail("persona@example.invalid", "Asunto", "Contenido", "silabus-outbox/id-sintetico");
        ArgumentCaptor<RequestOptions> options = ArgumentCaptor.forClass(RequestOptions.class);
        verify(emails).send(any(CreateEmailOptions.class), options.capture());
        assertThat(options.getValue().getIdempotencyKey()).isEqualTo("silabus-outbox/id-sintetico");
    }

    @Test void clasificaFallosTransitoriosYDefinitivosSinExponerRespuesta() throws Exception {
        when(resend.emails()).thenReturn(emails);
        for (int status : new int[]{400, 401, 403, 409, 422, 408, 429, 500, 503}) {
            doThrow(new ResendException(status, "Cuerpo privado con destinatario y token"))
                    .when(emails).send(any(CreateEmailOptions.class), any(RequestOptions.class));
            EmailDeliveryException failure = catchThrowableOfType(EmailDeliveryException.class,
                    () -> sender.sendHtmlEmail("persona@example.invalid", "Asunto", "Token privado", "id-sintetico"));
            assertThat(failure.isRetryable()).isEqualTo(status == 408 || status == 429 || status >= 500);
            assertThat(failure.getCode()).isEqualTo("HTTP_" + status);
            assertThat(failure.getMessage()).doesNotContain("privado", "token", "persona@example.invalid");
            assertThat(failure.getCause()).isNull();
        }
    }

    @Test void conflictoConcurrenteSeReintentaSinCambiarLaClave() throws Exception {
        when(resend.emails()).thenReturn(emails);
        ResendException concurrent = mock(ResendException.class);
        when(concurrent.getStatusCode()).thenReturn(409);
        when(concurrent.getErrorName()).thenReturn("concurrent_idempotent_requests");
        when(emails.send(any(CreateEmailOptions.class), any(RequestOptions.class))).thenThrow(concurrent);
        assertThatThrownBy(() -> sender.sendHtmlEmail("persona@example.invalid", "Asunto", "Contenido", "id-sintetico"))
                .isInstanceOfSatisfying(EmailDeliveryException.class, e -> assertThat(e.isRetryable()).isTrue());
    }

    @Test void falloDeConexionSeReintentaSinGuardarLaCausa() throws Exception {
        when(resend.emails()).thenReturn(emails);
        when(emails.send(any(CreateEmailOptions.class), any(RequestOptions.class)))
                .thenThrow(new ResendException("Fallo de conexión privado"));
        assertThatThrownBy(() -> sender.sendHtmlEmail("persona@example.invalid", "Asunto", "Contenido", "id-sintetico"))
                .isInstanceOfSatisfying(EmailDeliveryException.class, e -> {
                    assertThat(e.isRetryable()).isTrue();
                    assertThat(e.getCode()).isEqualTo("PROVIDER_UNAVAILABLE");
                    assertThat(e.getCause()).isNull();
                });
    }
}
