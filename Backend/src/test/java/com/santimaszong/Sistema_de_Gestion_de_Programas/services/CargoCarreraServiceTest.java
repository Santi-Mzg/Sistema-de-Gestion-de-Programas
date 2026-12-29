package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.carrera.CarreraUpdateComisionDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.security.ContextoPrograma;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.impl.CarreraServiceImpl;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException;
import org.junit.jupiter.api.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class CargoCarreraServiceTest {
    final CarreraRepository carreras=mock(CarreraRepository.class);
    final UserRepository users=mock(UserRepository.class);
    final EmailService email=mock(EmailService.class);
    final CarreraServiceImpl service=new CarreraServiceImpl(carreras,mock(CarreraPlanRepository.class),mock(DepartamentoService.class),
            mock(UsuarioDepartamentoService.class),users,mock(CarreraMapper.class),mock(CarreraPlanMapper.class),email,mock(ContextoPrograma.class),mock(DecisionComisionRepository.class));
    CarreraEntity carrera;
    UsuarioDepartamentoEntity anterior,siguiente;
    @BeforeEach void preparar() {
        var dept=new DepartamentoEntity(); dept.setId(3L);
        anterior=vinculo(7L,17L,dept); siguiente=vinculo(8L,18L,dept);
        anterior.getRoles().add(Rol.COORDINACION_COMISION_CURRICULAR);
        dept.getUsuarios().add(anterior); dept.getUsuarios().add(siguiente);
        carrera=new CarreraEntity(); carrera.setId(5L); carrera.setNombre("Carrera sintética"); carrera.setDepartamento(dept); carrera.setComision(anterior);
        anterior.setCarrerasComoComision(new HashSet<>(Set.of(carrera)));
        when(carreras.findById(5L)).thenReturn(Optional.of(carrera));
        when(users.findById(7L)).thenReturn(Optional.of(anterior.getUsuario()));
        when(users.findById(8L)).thenReturn(Optional.of(siguiente.getUsuario()));
    }
    UsuarioDepartamentoEntity vinculo(long userId,long id,DepartamentoEntity dept) {
        var user=new UserEntity(); user.setId(userId);
        var v=new UsuarioDepartamentoEntity(); v.setId(id); v.setUsuario(user); v.setDepartamento(dept); v.setActivo(true);
        v.setRoles(new HashSet<>(Set.of(Rol.DOCENTE))); v.setEmail(userId+"@example.test"); return v;
    }
    void asignar(Long id) { var dto=new CarreraUpdateComisionDTO(); dto.setComisionId(id); service.updateComision(5L,dto); }
    @Test void repetirAsignacionNoEscribeNiReenviaCorreos() {
        asignar(7L); verify(carreras,never()).save(any()); verifyNoInteractions(email);
    }
    @Test void noAsignaUnVinculoInactivo() {
        siguiente.setActivo(false);
        assertThatThrownBy(()->asignar(8L)).isInstanceOf(ValidacionFormularioException.class);
        assertThat(carrera.getComision()).isSameAs(anterior); verify(carreras,never()).save(any()); verifyNoInteractions(email);
    }
    @Test void retiraElRolAlDejarLaUltimaCarreraYConservaOtrosRoles() {
        asignar(8L); assertThat(carrera.getComision()).isSameAs(siguiente);
        assertThat(anterior.getRoles()).contains(Rol.DOCENTE).doesNotContain(Rol.COORDINACION_COMISION_CURRICULAR);
        assertThat(siguiente.getRoles()).contains(Rol.COORDINACION_COMISION_CURRICULAR);
    }
    @Test void conservaElRolSiTieneOtraCarreraAsignada() {
        var otra=new CarreraEntity(); otra.setId(6L); anterior.getCarrerasComoComision().add(otra);
        asignar(8L); assertThat(anterior.getRoles()).contains(Rol.COORDINACION_COMISION_CURRICULAR);
    }
}
