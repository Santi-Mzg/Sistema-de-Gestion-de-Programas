package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.area.AreaCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.departamento.DepartamentoCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.materia.MateriaCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.carrera.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.security.ProgramaWebConfig;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.dao.DataIntegrityViolationException;
import java.sql.SQLException;
import java.util.Set;
import static org.assertj.core.api.Assertions.*;

/** Pruebas de entrada y respuesta HTTP sin base ni datos institucionales. */
class EntityValidationTest {
    @Test void conservaElMensajeYLosCamposDeValidacionGeneral() {
        var errores = java.util.Map.of("nombre", "Este campo es obligatorio");
        var exception = new ValidacionFormularioException(errores);
        var result = new GlobalExceptionHandler().handleValidacionFormulario(exception, new MockHttpServletRequest());
        assertThat(exception.getMessage()).isEqualTo("Revise los campos indicados");
        assertThat(result.getStatusCode().value()).isEqualTo(422);
        assertThat(result.getBody().getMessage()).isEqualTo("Revise los campos indicados");
        assertThat(result.getBody().getErrors()).isEqualTo(errores);
    }
    @Test void losEnterosDelJsonNoSeTruncan() {
        var builder=tools.jackson.databind.json.JsonMapper.builder();
        ProgramaWebConfig.enterosSinTruncamiento().customize(builder);
        var mapper=builder.build();
        assertThatThrownBy(()->mapper.readValue("{\"version\":1.5}",CarreraPlanCreateDTO.class)).isInstanceOf(tools.jackson.core.JacksonException.class);
        assertThatThrownBy(()->mapper.readValue("{\"cantidadSemanas\":1.5}",com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.programa.ProgramaCargaDTO.class)).isInstanceOf(tools.jackson.core.JacksonException.class);
        assertThat(mapper.readValue("{\"version\":2}",CarreraPlanCreateDTO.class).getVersion()).isEqualTo(2);
    }
    @ParameterizedTest @ValueSource(strings={"", "  ", "\t"})
    void noPermiteVaciosEnAltasNiEdiciones(String valor) {
        var area=new AreaCreateDTO(); area.setNombre(valor);
        for (boolean nuevo:new boolean[]{true,false}) {
            assertThatThrownBy(()->ValidacionEntidades.area(area,nuevo)).isInstanceOf(ValidacionFormularioException.class);
            var materia=new MateriaCreateDTO(); materia.setNombre("Materia 1"); materia.setCodigo(valor); materia.setAreaId(2L);
            assertThatThrownBy(()->ValidacionEntidades.materia(materia,nuevo)).isInstanceOf(ValidacionFormularioException.class);
            var carrera=new CarreraCreateDTO(); carrera.setNombre("Carrera"); carrera.setDuracion(valor);
            assertThatThrownBy(()->ValidacionEntidades.carrera(carrera,nuevo)).isInstanceOf(ValidacionFormularioException.class);
            var departamento=new DepartamentoCreateDTO(); departamento.setNombre("Departamento"); departamento.setEmail(valor);
            assertThatThrownBy(()->ValidacionEntidades.departamento(departamento,nuevo)).isInstanceOf(ValidacionFormularioException.class);
        }
    }
    @ParameterizedTest @ValueSource(strings={"abc","1.5","0","-1","2147483648"})
    void duracionDebeSerEnteraYPositiva(String valor) {
        var d=new CarreraCreateDTO(); d.setDuracion(valor);
        assertThatThrownBy(()->ValidacionEntidades.carrera(d,false)).isInstanceOfSatisfying(ValidacionFormularioException.class,e->assertThat(e.getErrors()).containsKey("duracion"));
    }
    @Test void validaFormatosDeContacto() {
        var d=new DepartamentoCreateDTO(); d.setEmail("invalido"); d.setSitioWeb("no es una URL");
        assertThatThrownBy(()->ValidacionEntidades.departamento(d,false)).isInstanceOfSatisfying(ValidacionFormularioException.class,e->assertThat(e.getErrors()).containsKeys("email","sitioWeb"));
    }
    @Test void normalizaTextoYPermiteNombresDeEntidadesConNumeros() {
        var d=new MateriaCreateDTO(); d.setNombre("  Matemática 2  "); d.setCodigo(" MAT-02 "); d.setAreaId(2L);
        ValidacionEntidades.materia(d,true); assertThat(d.getNombre()).isEqualTo("Matemática 2"); assertThat(d.getCodigo()).isEqualTo("MAT-02");
    }
    @Test void rechazaPlanesInvalidos() {
        var d=new CarreraPlanCreateDTO(); d.setAnio("2099"); d.setVersion(0);
        assertThatThrownBy(()->ValidacionEntidades.plan(d)).isInstanceOfSatisfying(ValidacionFormularioException.class,e->assertThat(e.getErrors()).containsKeys("anio","version"));
    }
    @Test void rechazaRolesQueElAltaNoOfrece() {
        var d=new UserCreateDTO(); d.setNombre("Ana"); d.setApellido("Prueba"); d.setLegajo("100"); d.setEmail("ana@example.test"); d.setRoles(Set.of(Rol.SYSTEM_ADMIN));
        assertThatThrownBy(()->ValidacionEntidades.usuario(d,true)).isInstanceOfSatisfying(ValidacionFormularioException.class,e->assertThat(e.getErrors()).containsKey("roles"));
    }
    @Test void losDuplicadosSeDevuelvenEnElCampoCorrespondiente() {
        var sql=new org.hibernate.exception.ConstraintViolationException("conflicto sintético",new SQLException("sintético"),"usuarios_legajo_key");
        var result=new GlobalExceptionHandler().handleDataIntegrityViolation(new DataIntegrityViolationException("conflicto",sql),new MockHttpServletRequest());
        assertThat(result.getStatusCode().value()).isEqualTo(409);
        assertThat(result.getBody().getErrors()).containsKey("legajo").doesNotContainKey("Error");
    }
}
