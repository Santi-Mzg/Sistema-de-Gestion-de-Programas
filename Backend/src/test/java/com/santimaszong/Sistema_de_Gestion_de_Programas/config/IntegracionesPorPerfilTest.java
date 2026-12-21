package com.santimaszong.Sistema_de_Gestion_de_Programas.config;

import com.santimaszong.Sistema_de_Gestion_de_Programas.services.ai.formatterAPA.BibliografiaFormatterService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.ai.formatterAPA.providers.GeminiBibliografiaFormatterService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailSender;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.providers.ResendEmailSender;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionProgramaException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IntegracionesPorPerfilTest {

    @ParameterizedTest
    @ValueSource(strings = {"dast", "dev-local", "dev-local,dast", "uns,dast"})
    void perfilesDePruebaSeleccionanSoloIntegracionesSimuladas(String perfiles) {
        contexto(perfiles).run(context -> {
            assertThat(context).hasNotFailed()
                    .hasSingleBean(EmailSender.class)
                    .hasSingleBean(BibliografiaFormatterService.class)
                    .doesNotHaveBean(ResendEmailSender.class)
                    .doesNotHaveBean(GeminiBibliografiaFormatterService.class);

            assertThatCode(() -> context.getBean(EmailSender.class).sendHtmlEmail(
                    "destinatario@example.invalid", "Prueba sintetica", "Contenido sintetico"))
                    .doesNotThrowAnyException();

            assertThatThrownBy(() -> context.getBean(BibliografiaFormatterService.class)
                    .formatearAPA("Bibliografia sintetica"))
                    .isInstanceOf(ValidacionProgramaException.class)
                    .hasMessageContaining("deshabilitado");
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"uns", "default"})
    void otrosPerfilesConservanLosProveedoresReales(String perfil) {
        contexto(perfil).run(context -> {
            assertThat(context).hasNotFailed()
                    .hasSingleBean(EmailSender.class)
                    .hasSingleBean(BibliografiaFormatterService.class)
                    .doesNotHaveBean(DevLocalIntegracionesConfig.class);

            // Solo comprobar la seleccion; no invocar los proveedores reales.
            assertThat(context.getBean(EmailSender.class)).isInstanceOf(ResendEmailSender.class);
            assertThat(context.getBean(BibliografiaFormatterService.class))
                    .isInstanceOf(GeminiBibliografiaFormatterService.class);
        });
    }

    private ApplicationContextRunner contexto(String perfiles) {
        // Sin escaneo ni autoconfiguracion: no se cargan DB, seeder ni servidor.
        return new ApplicationContextRunner()
                .withUserConfiguration(DevLocalIntegracionesConfig.class,
                        ResendEmailSender.class, GeminiBibliografiaFormatterService.class)
                .withPropertyValues(
                        "resend.api.key=profile-test-placeholder",
                        "resend.from.email=remitente@example.invalid",
                        "gemini.api.key=profile-test-placeholder")
                .withInitializer(context -> context.getEnvironment()
                        .setActiveProfiles(perfiles.split(",")));
    }
}
