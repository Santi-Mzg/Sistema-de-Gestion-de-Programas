package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.AreaEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.CarreraEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.DepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.MateriaEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.ProgramaEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UserEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UsuarioDepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

class EmailServiceFrontendUrlTest {
    private static final String VERCEL_URL = "https://sistema-de-gestion-de-programas-fro.vercel.app";
    private static final String UNS_URL = "https://silabus.uns.edu.ar";
    private static final String DESTINATARIO = "destinatario@example.invalid";
    private static final String TOKEN_SINTETICO = "token-sintetico";

    static Stream<Arguments> configuracionesDeFrontend() {
        return Stream.of(
                Arguments.of(null, VERCEL_URL),
                Arguments.of(UNS_URL, UNS_URL),
                Arguments.of(UNS_URL + "/", UNS_URL),
                Arguments.of("https://frontend.example.invalid/sitio%20sintetico",
                        "https://frontend.example.invalid/sitio%20sintetico")
        );
    }

    @ParameterizedTest
    @MethodSource("configuracionesDeFrontend")
    void todosLosMensajesUsanElFrontendConfigurado(String urlConfigurada, String urlEsperada) {
        EmailSender sender = mock(EmailSender.class);
        ApplicationContextRunner runner = contextoConEmisorSimulado(sender);
        if (urlConfigurada != null) {
            runner = runner.withPropertyValues("app.frontend-url=" + urlConfigurada);
        }

        runner.run(context -> {
            assertThat(context).hasNotFailed().hasSingleBean(EmailService.class);
            EmailService service = context.getBean(EmailService.class);

            DepartamentoEntity departamento = new DepartamentoEntity();
            departamento.setNombre("Departamento sintético");
            UserEntity usuario = new UserEntity();
            usuario.setNombre("Persona sintética");
            usuario.setApellido("Prueba");
            UsuarioDepartamentoEntity destinatario = new UsuarioDepartamentoEntity();
            destinatario.setUsuario(usuario);
            destinatario.setEmail(DESTINATARIO);
            destinatario.setActivo(true);
            AreaEntity area = new AreaEntity();
            area.setNombre("Área sintética");
            area.setDepartamento(departamento);
            MateriaEntity materia = new MateriaEntity();
            materia.setNombre("Materia sintética");
            materia.setCodigo("SINT-1");
            materia.setDepartamento(departamento);
            materia.setArea(area);
            ProgramaEntity programa = new ProgramaEntity();
            programa.setMateria(materia);
            programa.setAnio(2026);
            CarreraEntity carrera = new CarreraEntity();
            carrera.setNombre("Carrera sintética");

            service.sendEmailNotificacionCargaSecretariaInicial(destinatario, programa);
            service.sendEmailNotificacionRevisionArea(destinatario, programa);
            service.sendEmailAsignacionCoordinadorArea(destinatario, area);
            service.sendEmailRemocionCoordinadorArea(destinatario, area);
            service.sendEmailNuevoUsuario(DESTINATARIO, TOKEN_SINTETICO);
            service.sendEmailNuevoDepartamento(DESTINATARIO, departamento.getNombre());
            service.sendEmailRecuperarPassword(DESTINATARIO, TOKEN_SINTETICO);
            service.sendEmailNotificacionCargaAdministrativo(DESTINATARIO, usuario, materia);
            service.sendEmailNotificacionCargaDocente(DESTINATARIO, programa, carrera);
            service.sendEmailNotificacionAprobacionComision(DESTINATARIO, usuario, materia);
            service.sendEmailNotificacionRechazo(DESTINATARIO, usuario, Rol.DOCENTE,
                    usuario, materia, "Justificación sintética");
            service.sendEmailNotificacionRechazoComision(DESTINATARIO, usuario,
                    usuario, materia, carrera, "Justificación sintética");
            service.sendEmailNotificacionRechazoOtrasComisiones(DESTINATARIO, usuario,
                    usuario, materia, carrera, Rol.ADMINISTRACION, "Justificación sintética");
            service.sendEmailAsignacionCargo(DESTINATARIO, usuario,
                    "Cargo sintético", "Ámbito", "Ámbito sintético");
            service.sendEmailRemocionCargo(DESTINATARIO, usuario,
                    "Cargo sintético", "Ámbito", "Ámbito sintético");

            ArgumentCaptor<String> asuntos = ArgumentCaptor.forClass(String.class);
            ArgumentCaptor<String> cuerpos = ArgumentCaptor.forClass(String.class);
            verify(sender, times(15)).sendHtmlEmail(eq(DESTINATARIO), asuntos.capture(), cuerpos.capture());
            verifyNoMoreInteractions(sender);

            for (int i = 0; i < cuerpos.getAllValues().size(); i++) {
                String asunto = asuntos.getAllValues().get(i);
                String cuerpo = cuerpos.getAllValues().get(i);
                if (asunto.equals("Bienvenido a Sílabus-UNS")
                        || asunto.equals("Cambio de contraseña - Sílabus UNS")) {
                    assertThat(cuerpo).as(asunto)
                            .contains(urlEsperada + "/set-password?token=" + TOKEN_SINTETICO);
                }
                if (!asunto.equals("Bienvenido a Sílabus-UNS")
                        && !asunto.equals("Actualización de cargo - Cargo sintético")) {
                    assertThat(cuerpo).as(asunto).contains("href='" + urlEsperada + "/login'");
                }
                if (!urlEsperada.equals(VERCEL_URL)) {
                    assertThat(cuerpo).as(asunto).doesNotContain(VERCEL_URL);
                }
            }
        });
    }

    @Test
    void construccionDirectaConservaLosEnlacesDeVercel() {
        EmailSender sender = mock(EmailSender.class);
        EmailService service = new EmailService(sender);

        service.sendEmailNuevoUsuario(DESTINATARIO, TOKEN_SINTETICO);

        ArgumentCaptor<String> cuerpo = ArgumentCaptor.forClass(String.class);
        verify(sender).sendHtmlEmail(eq(DESTINATARIO), eq("Bienvenido a Sílabus-UNS"), cuerpo.capture());
        assertThat(cuerpo.getValue()).contains(VERCEL_URL + "/set-password?token=" + TOKEN_SINTETICO);
        verifyNoMoreInteractions(sender);
    }

    @Test
    void configurarElFrontendNoReescribeLosDatosDelMensaje() {
        EmailSender sender = mock(EmailSender.class);
        contextoConEmisorSimulado(sender).withPropertyValues("app.frontend-url=" + UNS_URL)
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    UserEntity usuario = new UserEntity();
                    usuario.setNombre("Persona sintética");
                    MateriaEntity materia = new MateriaEntity();
                    materia.setNombre("Materia sintética");
                    materia.setCodigo("SINT-1");
                    String justificacion = "Texto sintético que menciona " + VERCEL_URL + "/manual";

                    context.getBean(EmailService.class).sendEmailNotificacionRechazo(
                            DESTINATARIO, usuario, Rol.DOCENTE, usuario, materia, justificacion);

                    ArgumentCaptor<String> cuerpo = ArgumentCaptor.forClass(String.class);
                    verify(sender).sendHtmlEmail(eq(DESTINATARIO), eq("Correcciones requeridas"), cuerpo.capture());
                    assertThat(cuerpo.getValue())
                            .contains("href='" + UNS_URL + "/login'", justificacion);
                    verifyNoMoreInteractions(sender);
                });
    }

    private ApplicationContextRunner contextoConEmisorSimulado(EmailSender sender) {
        // Solo estos dos beans: no se carga la aplicación, el seeder, la DB ni proveedores externos.
        return new ApplicationContextRunner()
                .withUserConfiguration(EmailService.class)
                .withBean(EmailSender.class, () -> sender);
    }
}
