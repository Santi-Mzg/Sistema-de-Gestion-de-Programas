package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.providers;

import com.resend.Resend;
import com.resend.core.exception.ResendException;
import com.resend.core.net.RequestOptions;
import com.resend.services.emails.model.CreateEmailOptions;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailSender;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailDeliveryException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;

@Service
@Profile("!dev-local")
public class ResendEmailSender implements EmailSender {

    private final Resend resend;
    private final String fromEmail;

    @Autowired
    public ResendEmailSender(
            @Value("${resend.api.key}") String apiKey,
            @Value("${resend.from.email}") String fromEmail
    ) {
        this(new Resend(apiKey), fromEmail);
    }

    ResendEmailSender(Resend resend, String fromEmail) {
        this.resend = resend;
        this.fromEmail = fromEmail;
    }

    @Override
    public void sendHtmlEmail(String to, String subject, String htmlBody){
        sendHtmlEmail(to, subject, htmlBody, null);
    }

    @Override
    public void sendHtmlEmail(String to, String subject, String htmlBody, String idempotencyKey) {

        CreateEmailOptions params = CreateEmailOptions.builder()
                .from(fromEmail)
                .to(to)
                .subject(subject)
                .html(htmlBody)
                .build();

        try {
            if (idempotencyKey == null) resend.emails().send(params);
            else resend.emails().send(params, RequestOptions.builder().setIdempotencyKey(idempotencyKey).build());

        } catch (ResendException e) {
            Integer status = e.getStatusCode();
            boolean concurrentRequest = Integer.valueOf(409).equals(status)
                    && "concurrent_idempotent_requests".equals(e.getErrorName());
            boolean retryable = status == null || status == 408 || status == 429 || status >= 500 || concurrentRequest;
            throw new EmailDeliveryException(retryable, status == null ? "PROVIDER_UNAVAILABLE" : "HTTP_" + status);
        }
    }
}
