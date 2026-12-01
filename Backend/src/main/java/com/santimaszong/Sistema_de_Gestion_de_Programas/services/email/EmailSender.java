package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email;

public interface EmailSender {

    void sendHtmlEmail(
            String to,
            String subject,
            String htmlBody
    );

    default void sendHtmlEmail(String to, String subject, String htmlBody, String idempotencyKey) {
        sendHtmlEmail(to, subject, htmlBody);
    }
}
