package com.santimaszong.Sistema_de_Gestion_de_Programas.security;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.*;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.access.AccessDeniedException;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.assertj.core.api.Assertions.*;

/** Verifica el actor real con repositorios simulados, sin servidor, base ni correo. */
class GestionEntidadesInterceptorTest {
    final UsuarioDepartamentoRepository users=mock(UsuarioDepartamentoRepository.class);
    final AreaRepository areas=mock(AreaRepository.class);
    final MateriaRepository materias=mock(MateriaRepository.class);
    final CarreraRepository carreras=mock(CarreraRepository.class);
    final CarreraPlanRepository planes=mock(CarreraPlanRepository.class);
    final GestionEntidadesInterceptor interceptor=new GestionEntidadesInterceptor(new ContextoPrograma(users),areas,materias,carreras,planes);
    UsuarioDepartamentoEntity actor;
    DepartamentoEntity dept;
    @BeforeEach void preparar() {
        var user=new UserEntity(); user.setId(7L); user.setLegajo("100"); user.setEnabled(true);
        dept=new DepartamentoEntity(); dept.setId(3L);
        actor=new UsuarioDepartamentoEntity(); actor.setUsuario(user); actor.setDepartamento(dept); actor.setActivo(true);
        when(users.findByUsuarioLegajoAndDepartamentoId("100",3L)).thenReturn(Optional.of(actor));
        var area=new AreaEntity(); area.setId(5L); area.setDepartamento(dept); when(areas.findById(5L)).thenReturn(Optional.of(area));
        var materia=new MateriaEntity(); materia.setId(5L); materia.setDepartamento(dept); when(materias.findById(5L)).thenReturn(Optional.of(materia));
        var carrera=new CarreraEntity(); carrera.setId(5L); carrera.setDepartamento(dept); when(carreras.findById(5L)).thenReturn(Optional.of(carrera));
        var plan=new CarreraPlanEntity(); plan.setId(9L); plan.setCarrera(carrera); when(planes.findById(9L)).thenReturn(Optional.of(plan));
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("100","sintetico"));
    }
    @AfterEach void limpiar() { SecurityContextHolder.clearContext(); }
    MockHttpServletRequest request(String method,String path,Rol rol) {
        var req=new MockHttpServletRequest(method,path); req.addHeader("X-Departamento-Activo","3"); req.addHeader("X-Rol-Activo",rol.name()); return req;
    }
    @ParameterizedTest
    @CsvSource({
        "POST,/api/departamentos,SYSTEM_ADMIN,true", "POST,/api/departamentos,SECRETARIA,false",
        "PATCH,/api/departamentos/40,SYSTEM_ADMIN,true", "PATCH,/api/departamentos/3,DIRECCION_ADMINISTRATIVA,false",
        "PATCH,/api/departamentos/3/cambiar_secretaria,DIRECCION_ADMINISTRATIVA,true",
        "PATCH,/api/departamentos/40/cambiar_secretaria,DIRECCION_ADMINISTRATIVA,false",
        "PATCH,/api/departamentos/40/cambiar_direccion_administrativa,SYSTEM_ADMIN,true",
        "POST,/api/departamentos/3/areas,SECRETARIA,true", "POST,/api/departamentos/3/areas,ADMINISTRACION,false",
        "POST,/api/departamentos/3/areas,DOCENTE,false", "POST,/api/departamentos/4/areas,SYSTEM_ADMIN,false",
        "POST,/api/materias,ADMINISTRACION,true", "POST,/api/materias,DOCENTE,false",
        "PUT,/api/materias/5,ADMINISTRACION,true", "PUT,/api/areas/5,DIRECCION_ADMINISTRATIVA,true",
        "POST,/api/departamentos/3/carreras,ADMINISTRACION,true", "POST,/api/departamentos/4/carreras,SYSTEM_ADMIN,false",
        "PATCH,/api/carreras/5,SECRETARIA,true", "PATCH,/api/carreras/5,COORDINACION_COMISION_CURRICULAR,false",
        "POST,/api/carreras/5/planes,ADMINISTRACION,true", "DELETE,/api/carreras/9/planes,ADMINISTRACION,true",
        "POST,/api/departamentos/3/usuarios,ADMINISTRACION,true", "POST,/api/departamentos/3/usuarios,DOCENTE,false",
        "PUT,/api/departamentos/3/usuarios/7,DOCENTE,true", "PUT,/api/departamentos/3/usuarios/8,DOCENTE,false",
        "PUT,/api/departamentos/3/usuarios/8,SECRETARIA,true", "PUT,/api/departamentos/4/usuarios/7,SYSTEM_ADMIN,false"
    })
    void aplicaLaMatrizAAltasEdicionesYAsignaciones(String method,String path,Rol rol,boolean permitido) {
        actor.setRoles(new HashSet<>(Set.of(rol)));
        var req=request(method,path,rol);
        if (permitido) assertThat(interceptor.preHandle(req,new MockHttpServletResponse(),new Object())).isTrue();
        else assertThatThrownBy(()->interceptor.preHandle(req,new MockHttpServletResponse(),new Object())).isInstanceOf(AccessDeniedException.class);
    }
    @Test void noAceptaUnRolInventadoEnLaCabecera() {
        actor.setRoles(new HashSet<>(Set.of(Rol.DOCENTE)));
        assertThatThrownBy(()->interceptor.preHandle(request("POST","/api/departamentos",Rol.SYSTEM_ADMIN),new MockHttpServletResponse(),new Object())).isInstanceOf(AccessDeniedException.class);
    }
    @Test void noPermiteModificarUnaEntidadDeOtroDepartamento() {
        actor.setRoles(new HashSet<>(Set.of(Rol.SYSTEM_ADMIN))); dept.setId(4L);
        assertThatThrownBy(()->interceptor.preHandle(request("PATCH","/api/carreras/5",Rol.SYSTEM_ADMIN),new MockHttpServletResponse(),new Object())).isInstanceOf(AccessDeniedException.class);
    }
    @Test void administracionNoReemplazaUnaComisionExistente() {
        actor.setRoles(new HashSet<>(Set.of(Rol.ADMINISTRACION)));
        carreras.findById(5L).orElseThrow().setComision(actor);
        assertThatThrownBy(()->interceptor.preHandle(request("PATCH","/api/carreras/5/cambiar_comision",Rol.ADMINISTRACION),new MockHttpServletResponse(),new Object())).isInstanceOf(AccessDeniedException.class);
    }
    @ParameterizedTest
    @CsvSource({
        "POST,/api/%64epartamentos/3/usuarios",
        "PUT,/api/departamentos/3/usuarios/%38",
        "PUT,/api/departamentos/3/usuarios/٨",
        "PUT,/api/departamentos/3;parametro=x/usuarios/8"
    })
    void lasVariantesDeRutaNoEvitanLaAutorizacion(String method,String path) {
        actor.setRoles(new HashSet<>(Set.of(Rol.DOCENTE)));
        assertThatThrownBy(()->interceptor.preHandle(request(method,path,Rol.DOCENTE),new MockHttpServletResponse(),new Object())).isInstanceOf(AccessDeniedException.class);
    }
    @Test void unUsuarioConVariosRolesDebeUsarElRolActivoDeLaCarga() {
        actor.setRoles(new HashSet<>(Set.of(Rol.DOCENTE,Rol.ADMINISTRACION)));
        var programas=new ProgramaContextInterceptor(new ContextoPrograma(users),mock(ProgramaRepository.class),areas,materias);
        assertThatThrownBy(()->programas.preHandle(request("PATCH","/api/departamentos/3/programas/5/administrativo-carg%61",Rol.DOCENTE),new MockHttpServletResponse(),new Object())).isInstanceOf(AccessDeniedException.class);
    }
}
