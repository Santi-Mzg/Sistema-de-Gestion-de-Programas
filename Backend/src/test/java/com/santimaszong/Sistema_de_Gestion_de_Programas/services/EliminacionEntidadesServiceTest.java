package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.security.ContextoPrograma;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth.AuthService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.impl.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.GlobalExceptionHandler;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

/** Repositorios y correo simulados; no inicia la aplicación ni accede a una base. */
class EliminacionEntidadesServiceTest {
    private static UsuarioDepartamentoEntity usuario() {
        var user = new UserEntity(); user.setId(7L); user.setEnabled(true);
        var vinculo = new UsuarioDepartamentoEntity(); vinculo.setId(20L); vinculo.setUsuario(user);
        vinculo.setEmail("usuario@example.test"); vinculo.setCarrerasComoComision(new HashSet<>());
        vinculo.getRoles().add(Rol.DOCENTE);
        user.getDepartamentos().add(vinculo);
        return vinculo;
    }

    @Nested class Departamentos {
        final DepartamentoRepository repo = mock(DepartamentoRepository.class);
        final EmailService correo = mock(EmailService.class);
        final DepartamentoServiceImpl service = new DepartamentoServiceImpl(repo, mock(UsuarioDepartamentoService.class), mock(DepartamentoMapper.class), correo);
        DepartamentoEntity departamento;
        @BeforeEach void preparar() {
            departamento = new DepartamentoEntity(); departamento.setId(3L);
            when(repo.findForUpdateById(3L)).thenReturn(Optional.of(departamento));
        }
        @ParameterizedTest @ValueSource(strings = {"áreas", "materias", "carreras", "usuarios activos", "usuarios inactivos"})
        void noBorraDependenciasNiHistorial(String dependencia) {
            switch (dependencia) {
                case "áreas" -> departamento.getAreas().add(new AreaEntity());
                case "materias" -> departamento.getMaterias().add(new MateriaEntity());
                case "carreras" -> departamento.getCarreras().add(new CarreraEntity());
                default -> { var vinculo = usuario(); vinculo.setActivo(dependencia.equals("usuarios activos")); departamento.getUsuarios().add(vinculo); }
            }
            assertThatThrownBy(() -> service.deleteDepartamento(3L)).isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining(dependencia.startsWith("usuarios") ? "usuarios" : dependencia);
            verify(repo, never()).delete(any(DepartamentoEntity.class));
            verify(repo, never()).deleteById(any());
            verifyNoInteractions(correo);
        }
        @Test void informaTodasLasDependenciasYElEstadoHttp() {
            departamento.getAreas().add(new AreaEntity()); departamento.getMaterias().add(new MateriaEntity());
            var error = catchThrowableOfType(() -> service.deleteDepartamento(3L), IllegalStateException.class);
            assertThat(error).hasMessageContaining("áreas").hasMessageContaining("materias");
            var respuesta = new GlobalExceptionHandler().handleIllegalStateException(error, new MockHttpServletRequest("DELETE", "/api/departamentos/3"));
            assertThat(respuesta.getStatusCode().value()).isEqualTo(400);
            assertThat(respuesta.getBody().getErrors()).containsEntry("Error", error.getMessage());
        }
        @Test void permiteBorrarUnDepartamentoVacio() { service.deleteDepartamento(3L); verify(repo).delete(departamento); }
        @Test void noBorraUnDepartamentoInexistente() {
            assertThatThrownBy(() -> service.deleteDepartamento(99L)).isInstanceOf(EntityNotFoundException.class);
            verify(repo, never()).delete(any(DepartamentoEntity.class));
        }
    }

    @Nested class Materias {
        final MateriaRepository repo = mock(MateriaRepository.class);
        final ProgramaRepository programas = mock(ProgramaRepository.class);
        final MateriaServiceImpl service = new MateriaServiceImpl(repo, mock(CarreraService.class), mock(AreaService.class), mock(MateriaMapper.class), programas, mock(ProgramaWorkflowService.class), mock(ContextoPrograma.class));
        MateriaEntity materia;
        @BeforeEach void preparar() { materia = new MateriaEntity(); materia.setId(5L); when(repo.findForUpdateById(5L)).thenReturn(Optional.of(materia)); }
        @ParameterizedTest @ValueSource(booleans = {true, false})
        void conservaProgramasAprobadosYEnPreparacion(boolean aprobado) {
            var programa = new ProgramaEntity(); programa.setEstadoActual(aprobado ? EstadoPrograma.APROBADO : EstadoPrograma.PENDIENTE_DE_DOCENTE);
            materia.getProgramas().add(programa);
            assertThatThrownBy(() -> service.deleteMateria(5L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("programas asociados");
            verify(repo, never()).delete(any(MateriaEntity.class)); verifyNoInteractions(programas);
            assertThat(materia.getProgramas()).containsExactly(programa);
        }
        @ParameterizedTest @ValueSource(booleans = {true, false})
        void conservaMateriasUsadasComoCorrelativas(boolean fuerte) {
            (fuerte ? materia.getRequierenComoFuerte() : materia.getRequierenComoDebil()).add(new ProgramaCarreraEntity());
            assertThatThrownBy(() -> service.deleteMateria(5L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("correlativa");
            verify(repo, never()).delete(any(MateriaEntity.class)); verifyNoInteractions(programas);
        }
        @Test void permiteBorrarUnaMateriaSinDependencias() { service.deleteMateria(5L); verify(repo).delete(materia); verifyNoInteractions(programas); }
        @Test void noBorraUnaMateriaInexistente() {
            assertThatThrownBy(() -> service.deleteMateria(99L)).isInstanceOf(EntityNotFoundException.class);
            verify(repo, never()).delete(any(MateriaEntity.class));
        }
    }

    @Nested class CarrerasYPlanes {
        final CarreraRepository carreras = mock(CarreraRepository.class);
        final CarreraPlanRepository planes = mock(CarreraPlanRepository.class);
        final DecisionComisionRepository decisiones = mock(DecisionComisionRepository.class);
        final UsuarioDepartamentoService usuarios = mock(UsuarioDepartamentoService.class);
        final EmailService correo = mock(EmailService.class);
        final CarreraServiceImpl service = new CarreraServiceImpl(carreras, planes, mock(DepartamentoService.class), usuarios, mock(UserRepository.class), mock(CarreraMapper.class), mock(CarreraPlanMapper.class), correo, mock(ContextoPrograma.class), decisiones);
        CarreraEntity carrera;
        CarreraPlanEntity plan;
        @BeforeEach void preparar() {
            carrera = new CarreraEntity(); carrera.setId(5L); carrera.setNombre("Carrera de prueba"); carrera.setPlanes(new ArrayList<>());
            plan = new CarreraPlanEntity(); plan.setId(8L); plan.setCarrera(carrera); plan.setMaterias(new ArrayList<>());
            when(carreras.findForUpdateById(5L)).thenReturn(Optional.of(carrera));
            when(planes.findForUpdateById(8L)).thenReturn(Optional.of(plan));
        }
        @Test void unaCarreraConPlanesNoPierdeSuComisionNiSusPlanes() {
            var comision = usuario(); comision.getRoles().add(Rol.COORDINACION_COMISION_CURRICULAR); carrera.setComision(comision); carrera.getPlanes().add(plan);
            assertThatThrownBy(() -> service.deleteCarrera(5L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("planes asociados");
            assertThat(comision.hasRole(Rol.COORDINACION_COMISION_CURRICULAR)).isTrue();
            assertThat(carrera.getPlanes()).containsExactly(plan);
            verify(carreras, never()).delete(any(CarreraEntity.class)); verifyNoInteractions(usuarios, correo, planes);
        }
        @Test void permiteBorrarUnaCarreraVaciaSinComision() {
            service.deleteCarrera(5L); verify(carreras).delete(carrera); verify(carreras).flush(); verifyNoInteractions(usuarios, correo);
        }
        @ParameterizedTest @ValueSource(longs = {0L, 1L})
        void retiraElRolSoloSiEraSuUltimaCarreraYNotifica(long otrasCarreras) {
            var comision = usuario(); comision.getRoles().add(Rol.COORDINACION_COMISION_CURRICULAR); carrera.setComision(comision);
            when(carreras.countByComisionId(20L)).thenReturn(otrasCarreras);
            service.deleteCarrera(5L);
            assertThat(comision.hasRole(Rol.COORDINACION_COMISION_CURRICULAR)).isEqualTo(otrasCarreras > 0);
            assertThat(comision.hasRole(Rol.DOCENTE)).isTrue();
            var orden = inOrder(carreras, usuarios, correo);
            orden.verify(carreras).delete(carrera); orden.verify(carreras).flush();
            orden.verify(carreras).countByComisionId(20L); orden.verify(usuarios).save(comision);
            orden.verify(correo).sendEmailRemocionCargo(comision.getEmail(), comision.getUsuario(), "Representante de la Comisión Curricular", "Carrera", "Carrera de prueba");
            verifyNoMoreInteractions(correo);
        }
        @Test void noRetiraRolesNiNotificaSiElBorradoFalla() {
            var comision = usuario(); comision.getRoles().add(Rol.COORDINACION_COMISION_CURRICULAR); carrera.setComision(comision);
            doThrow(new DataIntegrityViolationException("Fallo simulado")).when(carreras).flush();
            assertThatThrownBy(() -> service.deleteCarrera(5L)).isInstanceOf(DataIntegrityViolationException.class);
            assertThat(comision.hasRole(Rol.COORDINACION_COMISION_CURRICULAR)).isTrue(); verifyNoInteractions(usuarios, correo);
        }
        @ParameterizedTest @ValueSource(booleans = {true, false})
        void noEliminaPlanesConBloquesDeProgramas(boolean aprobado) {
            var programa = new ProgramaEntity(); programa.setEstadoActual(aprobado ? EstadoPrograma.APROBADO : EstadoPrograma.PENDIENTE_DE_DOCENTE);
            var bloque = new ProgramaCarreraEntity(); bloque.setPrograma(programa); plan.getMaterias().add(bloque);
            assertThatThrownBy(() -> service.deleteCarreraPlan(8L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("vinculado a programas");
            assertThat(plan.getMaterias()).containsExactly(bloque); verify(planes, never()).delete(any(CarreraPlanEntity.class));
        }
        @Test void conservaUnPlanConDecisionesAunqueSuBloqueYaNoExista() {
            when(decisiones.existsByCarreraPlanId(8L)).thenReturn(true);
            assertThatThrownBy(() -> service.deleteCarreraPlan(8L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("decisiones de comisión");
            verify(planes, never()).delete(any(CarreraPlanEntity.class));
        }
        @Test void permiteBorrarUnPlanSinVinculosNiDecisiones() { service.deleteCarreraPlan(8L); verify(planes).delete(plan); verifyNoInteractions(correo, usuarios); }
        @Test void lasEntidadesInexistentesNoSeEliminan() {
            assertThatThrownBy(() -> service.deleteCarrera(99L)).isInstanceOf(EntityNotFoundException.class);
            assertThatThrownBy(() -> service.deleteCarreraPlan(99L)).isInstanceOf(EntityNotFoundException.class);
            verify(carreras, never()).delete(any(CarreraEntity.class)); verify(planes, never()).delete(any(CarreraPlanEntity.class));
        }
    }

    @Nested class Programas {
        final ProgramaRepository repo = mock(ProgramaRepository.class);
        final ProgramaDraftRepository drafts = mock(ProgramaDraftRepository.class);
        final ProgramaServiceImpl service = new ProgramaServiceImpl(repo, mock(ProgramaCarreraRepository.class), drafts, mock(DecisionComisionRepository.class), mock(MateriaService.class), mock(AreaService.class), mock(CarreraService.class), mock(UsuarioDepartamentoService.class), mock(ProgramaResponseMapper.class), mock(ProgramaResponseReducedMapper.class), mock(ProgramaCargaMapper.class), mock(ProgramaCarreraMapper.class), mock(EmailService.class), mock(ProgramaWorkflowService.class), mock(ContextoPrograma.class));
        ProgramaEntity programa;
        @BeforeEach void preparar() { programa = new ProgramaEntity(); programa.setId(12L); when(repo.findForUpdateById(12L)).thenReturn(Optional.of(programa)); }
        @ParameterizedTest @ValueSource(booleans = {true, false})
        void conservaUnProgramaAprobadoPorEstadoOHistorial(boolean estadoActual) {
            if (estadoActual) programa.setEstadoActual(EstadoPrograma.APROBADO);
            else { var estado = new EstadoHistoricoEntity(); estado.setEstado(EstadoPrograma.APROBADO); programa.getHistorialEstados().add(estado); }
            assertThatThrownBy(() -> service.delete(12L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("programa aprobado");
            verify(repo, never()).delete(any(ProgramaEntity.class)); verifyNoInteractions(drafts);
        }
        @Test void conservaPorAhoraLaEliminacionDeProgramasNuncaAprobados() {
            programa.setEstadoActual(EstadoPrograma.PENDIENTE_DE_DOCENTE);
            service.delete(12L); verify(repo).delete(programa); verifyNoInteractions(drafts);
        }
        @Test void noEliminaUnProgramaInexistente() {
            assertThatThrownBy(() -> service.delete(99L)).isInstanceOf(EntityNotFoundException.class);
            verify(repo, never()).delete(any(ProgramaEntity.class));
        }
    }

    @Nested class BajaUsuarios {
        final UserRepository repo = mock(UserRepository.class);
        final AreaRepository areas = mock(AreaRepository.class);
        final UsuarioDepartamentoService vinculos = mock(UsuarioDepartamentoService.class);
        final EmailService correo = mock(EmailService.class);
        final ProgramaService programas = mock(ProgramaService.class);
        final UserServiceImpl service = new UserServiceImpl(repo, mock(PasswordTokenRepository.class), mock(AuthService.class), vinculos, correo, programas, mock(UserMapper.class), mock(PasswordEncoder.class), areas);
        UsuarioDepartamentoEntity vinculo;
        @BeforeEach void preparar() {
            vinculo = usuario(); vinculo.getRoles().add(Rol.COORDINADOR_AREA);
            when(repo.findById(7L)).thenReturn(Optional.of(vinculo.getUsuario()));
            when(vinculos.findByUsuarioIdAndDepartamentoId(7L, 3L)).thenReturn(vinculo);
        }
        @Test void exigeDesasignarLasAreasAntesDeDarDeBaja() {
            when(areas.countByCoordinadorId(20L)).thenReturn(1L);
            assertThatThrownBy(() -> service.deleteUserFromDepartamento(7L, 3L)).isInstanceOf(IllegalStateException.class).hasMessageContaining("reasignar o desasignar");
            assertThat(vinculo.isActivo()).isTrue(); assertThat(vinculo.getUsuario().isEnabled()).isTrue();
            assertThat(vinculo.getRoles()).contains(Rol.COORDINADOR_AREA, Rol.DOCENTE);
            verify(vinculos, never()).save(any()); verify(repo, never()).save(any()); verifyNoInteractions(correo);
        }
        @ParameterizedTest @ValueSource(strings = {"carreras", "secretaria", "direccion", "docente"})
        void cadaResponsabilidadImpideLaBajaConUnAvisoEspecifico(String responsabilidad) throws Exception {
            String motivo;
            switch (responsabilidad) {
                case "carreras" -> {
                    vinculo.getCarrerasComoComision().add(new CarreraEntity());
                    motivo = "No se puede dar de baja al usuario porque coordina una o más carreras. Primero debe reasignar la representación de esas carreras a otro usuario.";
                }
                case "secretaria" -> {
                    vinculo.getRoles().add(Rol.SECRETARIA);
                    motivo = "No se puede dar de baja al usuario porque actualmente ocupa el cargo de Secretaría Académica. Primero debe asignar otra persona a Secretaría Académica del departamento.";
                }
                case "direccion" -> {
                    vinculo.getRoles().add(Rol.DIRECCION_ADMINISTRATIVA);
                    motivo = "No se puede dar de baja al usuario porque actualmente ocupa el cargo de Dirección Administrativa. Primero debe asignar otra persona a Dirección Administrativa del departamento.";
                }
                default -> {
                    when(programas.tieneProgramasActivosComoDocente(vinculo)).thenReturn(true);
                    motivo = "No se puede dar de baja al usuario porque es docente responsable de uno o más programas en proceso. Primero debe reasignar esos programas a otro docente o finalizar su tramitación.";
                }
            }
            var roles = new HashSet<>(vinculo.getRoles());
            var registro = new EstadoHistoricoEntity(); vinculo.getHistorialAcciones().add(registro);
            var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(
                    new com.santimaszong.Sistema_de_Gestion_de_Programas.controller.UserController(service))
                    .setControllerAdvice(new GlobalExceptionHandler()).build();
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/departamentos/3/usuarios/7"))
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isBadRequest())
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.errors.Error").value(motivo));
            assertThat(vinculo.isActivo()).isTrue(); assertThat(vinculo.getFechaBaja()).isNull();
            assertThat(vinculo.getUsuario().isEnabled()).isTrue(); assertThat(vinculo.getRoles()).isEqualTo(roles);
            assertThat(vinculo.getHistorialAcciones()).containsExactly(registro);
            verify(vinculos, never()).save(any()); verify(repo, never()).save(any()); verifyNoInteractions(correo);
        }
        @ParameterizedTest @ValueSource(strings = {"carreras", "secretaria", "direccion", "docente"})
        void permiteLaBajaDespuesDeResolverLaResponsabilidad(String responsabilidad) {
            switch (responsabilidad) {
                case "carreras" -> vinculo.getCarrerasComoComision().add(new CarreraEntity());
                case "secretaria" -> vinculo.getRoles().add(Rol.SECRETARIA);
                case "direccion" -> vinculo.getRoles().add(Rol.DIRECCION_ADMINISTRATIVA);
                default -> when(programas.tieneProgramasActivosComoDocente(vinculo)).thenReturn(true);
            }
            assertThatThrownBy(() -> service.deleteUserFromDepartamento(7L, 3L)).isInstanceOf(IllegalStateException.class);
            verify(vinculos, never()).save(any());
            switch (responsabilidad) {
                case "carreras" -> vinculo.getCarrerasComoComision().clear();
                case "secretaria" -> vinculo.getRoles().remove(Rol.SECRETARIA);
                case "direccion" -> vinculo.getRoles().remove(Rol.DIRECCION_ADMINISTRATIVA);
                default -> when(programas.tieneProgramasActivosComoDocente(vinculo)).thenReturn(false);
            }
            service.deleteUserFromDepartamento(7L, 3L);
            assertThat(vinculo.isActivo()).isFalse(); assertThat(vinculo.getRoles()).isEmpty();
            verify(vinculos).save(vinculo);
        }
        @ParameterizedTest @ValueSource(booleans = {true, false})
        void laBajaLogicaConservaLosDatosYRespetaOtrosDepartamentos(boolean otroDepartamentoActivo) {
            var user = vinculo.getUsuario();
            if (otroDepartamentoActivo) { var otro = new UsuarioDepartamentoEntity(); otro.setActivo(true); user.getDepartamentos().add(otro); }
            var registro = new EstadoHistoricoEntity(); vinculo.getHistorialAcciones().add(registro);
            service.deleteUserFromDepartamento(7L, 3L);
            assertThat(vinculo.isActivo()).isFalse(); assertThat(vinculo.getFechaBaja()).isNotNull();
            assertThat(vinculo.getRoles()).isEmpty(); assertThat(vinculo.getHistorialAcciones()).containsExactly(registro);
            assertThat(user.isEnabled()).isEqualTo(otroDepartamentoActivo);
            verify(vinculos).save(vinculo); verifyNoInteractions(correo);
        }
    }
}
