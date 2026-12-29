package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.security.ContextoPrograma;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.AreaMapper;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.impl.AreaServiceImpl;
import com.santimaszong.Sistema_de_Gestion_de_Programas.controller.AreaController;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AreaCoordinacionServiceTest {
    AreaRepository areas = mock(AreaRepository.class);
    UsuarioDepartamentoRepository usuarios = mock(UsuarioDepartamentoRepository.class);
    ContextoPrograma contexto = mock(ContextoPrograma.class);
    ProgramaWorkflowService circuito = mock(ProgramaWorkflowService.class);
    EmailService correo = mock(EmailService.class);
    AreaService service = new AreaServiceImpl(mock(DepartamentoService.class), areas, mock(AreaMapper.class),
            usuarios, contexto, circuito, correo, mock(com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.UserReducedMapper.class));
    DepartamentoEntity departamento;
    UsuarioDepartamentoEntity anterior;
    AreaEntity area;
    @BeforeEach void preparar() {
        departamento = new DepartamentoEntity(); departamento.setId(1L);
        anterior = new UsuarioDepartamentoEntity(); anterior.setId(20L); anterior.setDepartamento(departamento);
        UserEntity usuario = new UserEntity(); usuario.setId(5L); anterior.setUsuario(usuario);
        anterior.getRoles().add(Rol.COORDINADOR_AREA);
        area = new AreaEntity(); area.setId(10L); area.setNombre("Área de prueba"); area.setDepartamento(departamento); area.setCoordinador(anterior);
        when(areas.findForUpdateById(10L)).thenReturn(Optional.of(area));
        when(contexto.exigir("actor", 1L, Rol.SECRETARIA)).thenReturn(anterior);
    }
    @Test void conservaRolSiCoordinaOtraArea() {
        when(areas.countByCoordinadorId(20L)).thenReturn(1L);
        service.updateCoordinador("actor", 1L, Rol.SECRETARIA, 10L, null);
        assertThat(anterior.hasRole(Rol.COORDINADOR_AREA)).isTrue();
        verify(circuito).omitirArea(area, anterior, Rol.SECRETARIA);
        verify(correo).sendEmailRemocionCoordinadorArea(anterior, area);
    }
    @Test void retiraRolAlDejarLaUltimaAreaInclusoSiEsAdministrador() {
        anterior.getUsuario().setAdmin(true);
        service.updateCoordinador("actor", 1L, Rol.SECRETARIA, 10L, null);
        assertThat(anterior.hasRole(Rol.COORDINADOR_AREA)).isFalse();
        assertThat(area.getCoordinador()).isNull();
    }
    @Test void noPermiteAsignarUsuarioDeOtroDepartamento() {
        when(usuarios.findByUsuarioIdAndDepartamentoId(99L, 1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.updateCoordinador("actor", 1L, Rol.SECRETARIA, 10L, 99L)).isInstanceOf(IllegalArgumentException.class);
        assertThat(area.getCoordinador()).isSameAs(anterior);
        verifyNoInteractions(correo, circuito);
    }
    @Test void reemplazarNoAvanzaLosProgramas() {
        UsuarioDepartamentoEntity nuevo = new UsuarioDepartamentoEntity(); nuevo.setId(21L); nuevo.setUsuario(new UserEntity());
        when(usuarios.findByUsuarioIdAndDepartamentoId(6L, 1L)).thenReturn(Optional.of(nuevo));
        service.updateCoordinador("actor", 1L, Rol.SECRETARIA, 10L, 6L);
        assertThat(nuevo.hasRole(Rol.COORDINADOR_AREA)).isTrue();
        assertThat(area.getCoordinador()).isSameAs(nuevo);
        verify(correo).sendEmailRemocionCoordinadorArea(anterior, area);
        verify(correo).sendEmailAsignacionCoordinadorArea(nuevo, area);
        verifyNoMoreInteractions(correo);
        verifyNoInteractions(circuito);
    }
    @Test void docenteNoPuedeAsignarCoordinador() {
        when(contexto.exigir("actor", 1L, Rol.DOCENTE)).thenReturn(anterior);
        assertThatThrownBy(() -> service.updateCoordinador("actor", 1L, Rol.DOCENTE, 10L, null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(correo, circuito);
    }

    @ParameterizedTest @ValueSource(booleans = {true, false})
    void noEliminaUnAreaConMateriasNiModificaSuCoordinador(boolean tieneCoordinador) {
        if (!tieneCoordinador) area.setCoordinador(null);
        area.getMaterias().add(new MateriaEntity());
        assertThatThrownBy(() -> service.deleteArea(10L)).isInstanceOf(IllegalStateException.class)
                .hasMessage("No se puede eliminar el área porque tiene materias asignadas. Primero debe reasignar dichas materias a otras áreas.");
        verify(areas, never()).delete(any(AreaEntity.class));
        verify(areas, never()).flush();
        verify(areas, never()).countByCoordinadorId(any());
        assertThat(anterior.hasRole(Rol.COORDINADOR_AREA)).isTrue();
        assertThat(area.getCoordinador()).isEqualTo(tieneCoordinador ? anterior : null);
        verifyNoInteractions(correo, circuito);
    }

    @Test void eliminarLaUltimaAreaRetiraSoloElRolDeCoordinadorYNotificaTrasElBorrado() {
        anterior.getRoles().add(Rol.DOCENTE);
        anterior.getUsuario().setAdmin(true);
        service.deleteArea(10L);
        assertThat(anterior.getRoles()).containsExactly(Rol.DOCENTE);
        var orden = inOrder(areas, correo);
        orden.verify(areas).delete(area);
        orden.verify(areas).flush();
        orden.verify(areas).countByCoordinadorId(20L);
        orden.verify(correo).sendEmailRemocionCoordinadorArea(anterior, area);
        verifyNoMoreInteractions(correo);
        verifyNoInteractions(circuito);
    }

    @Test void eliminarUnaDeVariasAreasConservaElRolYNotificaLaDesasignacion() {
        when(areas.countByCoordinadorId(20L)).thenReturn(1L);
        service.deleteArea(10L);
        assertThat(anterior.hasRole(Rol.COORDINADOR_AREA)).isTrue();
        verify(areas).delete(area);
        verify(areas).flush();
        verify(correo).sendEmailRemocionCoordinadorArea(anterior, area);
        verifyNoMoreInteractions(correo);
        verifyNoInteractions(circuito);
    }

    @Test void eliminaUnAreaSinCoordinadorSinEnviarCorreoNiCambiarRoles() {
        area.setCoordinador(null);
        service.deleteArea(10L);
        verify(areas).delete(area);
        verify(areas).flush();
        verify(areas, never()).countByCoordinadorId(any());
        verifyNoInteractions(correo, circuito, usuarios);
    }

    @Test void noNotificaNiRetiraElRolSiFallaElBorrado() {
        doThrow(new DataIntegrityViolationException("Conflicto simulado")).when(areas).flush();
        assertThatThrownBy(() -> service.deleteArea(10L)).isInstanceOf(DataIntegrityViolationException.class);
        assertThat(anterior.hasRole(Rol.COORDINADOR_AREA)).isTrue();
        verify(areas, never()).countByCoordinadorId(any());
        verifyNoInteractions(correo, circuito);
    }

    @Test void noEliminaUnAreaInexistente() {
        assertThatThrownBy(() -> service.deleteArea(99L)).isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
        verify(areas, never()).delete(any(AreaEntity.class));
        verify(areas, never()).flush();
        verifyNoInteractions(correo, circuito);
    }

    @Test void laApiExplicaQueLasMateriasDebenReasignarseAntesDeEliminar() throws Exception {
        area.getMaterias().add(new MateriaEntity());
        var mvc = MockMvcBuilders.standaloneSetup(new AreaController(service))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(delete("/api/areas/10"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.Error").value("No se puede eliminar el área porque tiene materias asignadas. Primero debe reasignar dichas materias a otras áreas."));
        verify(areas, never()).delete(any(AreaEntity.class));
        verifyNoInteractions(correo, circuito);
    }

    @Test void laApiConfirmaCon204LaEliminacionPermitida() throws Exception {
        area.setCoordinador(null);
        var mvc = MockMvcBuilders.standaloneSetup(new AreaController(service))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(delete("/api/areas/10")).andExpect(status().isNoContent());
        verify(areas).delete(area);
    }
}
