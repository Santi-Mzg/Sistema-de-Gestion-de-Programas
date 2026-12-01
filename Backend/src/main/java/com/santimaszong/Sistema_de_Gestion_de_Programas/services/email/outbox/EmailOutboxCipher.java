package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

@Component
public class EmailOutboxCipher {
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public EmailOutboxCipher(@Value("${APP_EMAIL_OUTBOX_ENCRYPTION_KEY:${app.email-outbox.encryption-key:}}") String encodedKey, Environment environment) {
        byte[] bytes;
        if (encodedKey.isBlank() && environment.acceptsProfiles(Profiles.of("ci", "dast", "dev-local"))) {
            // Exclusivo de perfiles sintéticos, cuyo worker está deshabilitado. Nunca utilizar en producción.
            bytes = new byte[32];
        } else {
            try { bytes = Base64.getDecoder().decode(encodedKey); }
            catch (IllegalArgumentException ex) { throw new IllegalStateException("La clave de outbox debe ser Base64 de 32 bytes"); }
        }
        if (bytes.length != 32) throw new IllegalStateException("Configurar APP_EMAIL_OUTBOX_ENCRYPTION_KEY con 32 bytes aleatorios en Base64");
        key = new SecretKeySpec(bytes, "AES");
        java.util.Arrays.fill(bytes, (byte) 0);
    }

    public String encrypt(String id, String recipient, String subject, String html) {
        byte[] nonce = new byte[12];
        random.nextBytes(nonce);
        try {
            Cipher cipher = cipher(Cipher.ENCRYPT_MODE, nonce, id, recipient, subject);
            byte[] encrypted = cipher.doFinal(html.getBytes(StandardCharsets.UTF_8));
            return "v1:" + Base64.getEncoder().encodeToString(ByteBuffer.allocate(nonce.length + encrypted.length).put(nonce).put(encrypted).array());
        } catch (GeneralSecurityException ex) { throw new IllegalStateException("No se pudo cifrar el correo pendiente"); }
    }

    public String decrypt(String id, String recipient, String subject, String payload) {
        try {
            if (payload == null || !payload.startsWith("v1:")) throw new IllegalArgumentException();
            byte[] bytes = Base64.getDecoder().decode(payload.substring(3));
            if (bytes.length < 28) throw new IllegalArgumentException();
            ByteBuffer buffer = ByteBuffer.wrap(bytes);
            byte[] nonce = new byte[12]; buffer.get(nonce);
            byte[] encrypted = new byte[buffer.remaining()]; buffer.get(encrypted);
            return new String(cipher(Cipher.DECRYPT_MODE, nonce, id, recipient, subject).doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException ex) {
            throw new IllegalArgumentException("El contenido del correo pendiente no supera la validación criptográfica");
        }
    }

    private Cipher cipher(int mode, byte[] nonce, String id, String recipient, String subject) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, key, new GCMParameterSpec(128, nonce));
        cipher.updateAAD((id + "\n" + recipient + "\n" + subject).getBytes(StandardCharsets.UTF_8));
        return cipher;
    }
}
