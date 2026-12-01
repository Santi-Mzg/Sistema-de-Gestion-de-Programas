package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email;

import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.outbox.EmailOutboxCipher;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import java.util.Base64;
import static org.assertj.core.api.Assertions.*;

class EmailOutboxCipherTest {
    @Test void produccionRequiereClaveDe256Bits() {
        assertThatThrownBy(() -> new EmailOutboxCipher("", new MockEnvironment())).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new EmailOutboxCipher("inválida", new MockEnvironment())).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new EmailOutboxCipher(Base64.getEncoder().encodeToString(new byte[16]), new MockEnvironment()))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test void cifradoEsAleatorioYAutenticaIdentidadDestinatarioYAsunto() {
        var cipher = new EmailOutboxCipher(Base64.getEncoder().encodeToString(new byte[32]), new MockEnvironment());
        String encrypted = cipher.encrypt("id", "persona@example.invalid", "Asunto", "token sintético");
        assertThat(cipher.encrypt("id", "persona@example.invalid", "Asunto", "token sintético")).isNotEqualTo(encrypted);
        assertThat(cipher.decrypt("id", "persona@example.invalid", "Asunto", encrypted)).isEqualTo("token sintético");
        assertThatThrownBy(() -> cipher.decrypt("otro-id", "persona@example.invalid", "Asunto", encrypted)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> cipher.decrypt("id", "otra@example.invalid", "Asunto", encrypted)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> cipher.decrypt("id", "persona@example.invalid", "Otro asunto", encrypted)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test void perfilesSinteticosPuedenArrancarSinClaveExterna() {
        for (String profile : new String[]{"ci", "dast", "dev-local"}) {
            MockEnvironment env = new MockEnvironment(); env.setActiveProfiles(profile);
            assertThatCode(() -> new EmailOutboxCipher("", env)).doesNotThrowAnyException();
        }
    }
}
