package com.santimaszong.Sistema_de_Gestion_de_Programas.security;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.AreaEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.DepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.ProgramaEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UsuarioDepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EstadoPrograma;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.AreaRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.MateriaRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.ProgramaRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.servlet.HandlerMapping;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** Autorización con peticiones sintéticas y repositorios simulados, sin servidor ni base. */
class ProgramaContextInterceptorTest {
    private final ContextoPrograma contexto = mock(ContextoPrograma.class);
    private final ProgramaRepository programas = mock(ProgramaRepository.class);
    private final AreaRepository areas = mock(AreaRepository.class);
    private final ProgramaContextInterceptor interceptor = new ProgramaContextInterceptor(
            contexto, programas, areas, mock(MateriaRepository.class));
    private UsuarioDepartamentoEntity actor;
    private ProgramaEntity programa;
    private AreaEntity area;

    @BeforeEach
    void preparar() {
        actor = new UsuarioDepartamentoEntity();
        actor.setId(7L);
        programa = new ProgramaEntity();
        programa.setId(12L);
        programa.setEstadoActual(EstadoPrograma.APROBADO);
        var departamento = new DepartamentoEntity();
        departamento.setId(3L);
        area = new AreaEntity();
        area.setId(5L);
        area.setDepartamento(departamento);
        area.setCoordinador(actor);
        when(contexto.exigir(eq("100"), eq(3L), any(Rol.class))).thenReturn(actor);
        when(programas.findById(12L)).thenReturn(Optional.of(programa));
        when(areas.findById(5L)).thenReturn(Optional.of(area));
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("100", "sintetico"));
    }

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletRequest peticion(String metodo, String ruta, Rol rol, Map<String, String> variables) {
        var req = new MockHttpServletRequest(metodo, ruta);
        req.addHeader("X-Departamento-Activo", "3");
        req.addHeader("X-Rol-Activo", rol.name());
        req.setAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE, variables);
        return req;
    }

    private boolean autorizar(MockHttpServletRequest req) {
        return interceptor.preHandle(req, new MockHttpServletResponse(), new Object());
    }

    @ParameterizedTest
    @EnumSource(Rol.class)
    void crearUnProgramaRequiereElRolAdministracion(Rol rol) {
        var req = peticion("POST", "/api/departamentos/3/programas", rol, Map.of("deptId", "3"));
        if (rol == Rol.ADMINISTRACION) assertThat(autorizar(req)).isTrue();
        else assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(programas, areas);
    }

    @ParameterizedTest
    @CsvSource({
            "GET,/api/programas/12,SECRETARIA",
            "GET,/api/programas/12/pdf,SECRETARIA",
            "PATCH,/api/departamentos/3/programas/12/estado,SECRETARIA",
            "PATCH,/api/departamentos/3/programas/12/administrativo-carga,ADMINISTRACION",
            "PATCH,/api/departamentos/3/programas/12/secretaria-carga,SECRETARIA",
            "PATCH,/api/departamentos/3/programas/12/docente-carga,DOCENTE",
            "PATCH,/api/departamentos/3/programas/12/profesor-carga,DOCENTE",
            "GET,/api/progra%6das/12,SECRETARIA",
            "GET,/api/programas//12,SECRETARIA"
    })
    void lasRutasDeProgramaConservanLaConsultaDePermisos(String metodo, String ruta, Rol rol) {
        assertThat(autorizar(peticion(metodo, ruta, rol, Map.of("deptId", "3", "id", "12")))).isTrue();
        verify(contexto).consultar(programa, actor, rol);
    }

    @ParameterizedTest
    @CsvSource({
            "administrativo-carga,DOCENTE", "secretaria-carga,ADMINISTRACION",
            "docente-carga,SECRETARIA", "profesor-carga,ADMINISTRACION"
    })
    void lasCargasRechazanUnRolActivoDiferente(String accion, Rol rol) {
        var req = peticion("PATCH", "/api/departamentos/3/programas/12/" + accion,
                rol, Map.of("deptId", "3", "id", "12"));
        assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(programas);
    }

    @Test
    void conservaElContextPathYLosIdentificadoresConCerosIniciales() {
        var req = peticion("GET", "/silabus/api/programas/0012", Rol.SECRETARIA, Map.of("id", "0012"));
        req.setContextPath("/silabus");
        assertThat(autorizar(req)).isTrue();
        verify(contexto).consultar(programa, actor, Rol.SECRETARIA);
    }

    @Test
    void propagaElRechazoDeConsultaDelPrograma() {
        doThrow(new AccessDeniedException("Programa ajeno al actor")).when(contexto)
                .consultar(programa, actor, Rol.DOCENTE);
        var req = peticion("GET", "/api/programas/12", Rol.DOCENTE, Map.of("id", "12"));
        assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class)
                .hasMessage("Programa ajeno al actor");
    }

    @ParameterizedTest
    @EnumSource(Rol.class)
    void eliminarConservaLaRestriccionDeRoles(Rol rol) {
        var req = peticion("DELETE", "/api/programas/12", rol, Map.of("id", "12"));
        if (rol == Rol.SECRETARIA || rol == Rol.SYSTEM_ADMIN) assertThat(autorizar(req)).isTrue();
        else assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class);
        verify(contexto).consultar(programa, actor, rol);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/areas/5", "/api/departamentos/3/areas/5/coordinador", "/api/ar%65as/5"})
    void lasRutasDeAreaConservanLaAsignacionDelCoordinador(String ruta) {
        assertThat(autorizar(peticion("GET", ruta, Rol.COORDINADOR_AREA, Map.of("deptId", "3", "id", "5")))).isTrue();
        verify(areas).findById(5L);
    }

    @Test
    void noPermiteConsultarUnAreaDeOtroDepartamento() {
        area.getDepartamento().setId(4L);
        var req = peticion("GET", "/api/areas/5", Rol.SYSTEM_ADMIN, Map.of("id", "5"));
        assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class)
                .hasMessage("El área no pertenece al departamento activo");
    }

    @Test
    void noPermiteConsultarUnAreaSinAsignacionAlCoordinador() {
        area.setCoordinador(null);
        var req = peticion("GET", "/api/areas/5", Rol.COORDINADOR_AREA, Map.of("id", "5"));
        assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class)
                .hasMessage("El área no está asignada al coordinador");
    }

    @ParameterizedTest
    @EnumSource(Rol.class)
    void modificarAreasConservaLaRestriccionDeRoles(Rol rol) {
        var req = peticion("PATCH", "/api/departamentos/3/areas/5/coordinador", rol, Map.of("deptId", "3", "id", "5"));
        if (rol == Rol.SECRETARIA || rol == Rol.DIRECCION_ADMINISTRATIVA || rol == Rol.SYSTEM_ADMIN)
            assertThat(autorizar(req)).isTrue();
        else assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class);
    }

    @ParameterizedTest
    @CsvSource({"POST,/api/departamentos/3/programas/draft/4", "GET,/api/departamentos/3/programas/pendientes",
            "GET,/api/departamentos/3/programas/anios", "GET,/api/departamentos/3/programas-coordinacion/pendientes"})
    void listadosYBorradoresNoSeConfundenConUnProgramaIndividual(String metodo, String ruta) {
        assertThat(autorizar(peticion(metodo, ruta, Rol.DOCENTE, Map.of("deptId", "3")))).isTrue();
        verifyNoInteractions(programas, areas);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/programas/12x", "/api/programas/-12", "/api/programas/١٢"})
    void unSegmentoQueNoEsUnIdDecimalNoSeInterpretaComoPrograma(String ruta) {
        assertThat(autorizar(peticion("GET", ruta, Rol.SECRETARIA, Map.of("id", "12")))).isTrue();
        verifyNoInteractions(programas);
    }

    @Test
    void noConfundeElIdDelAreaConUnProgramaEnOtraPosicionDeLaRuta() {
        assertThat(autorizar(peticion("GET", "/api/programas/pendientes/areas/5", Rol.SECRETARIA, Map.of("id", "5")))).isTrue();
        verifyNoInteractions(programas);
        verify(areas).findById(5L);
    }

    @Test
    void rechazaUnDepartamentoDeRutaDiferenteAlActivo() {
        var req = peticion("GET", "/api/departamentos/4/programas/12/estado", Rol.SYSTEM_ADMIN, Map.of("deptId", "4", "id", "12"));
        assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(programas);
    }

    @Test
    void rechazaUnRolDeParametroDiferenteAlActivo() {
        var req = peticion("GET", "/api/programas/12", Rol.SECRETARIA, Map.of("id", "12"));
        req.addParameter("rolActivo", "SYSTEM_ADMIN");
        assertThatThrownBy(() -> autorizar(req)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(programas);
    }
}
