package com.santimaszong.Sistema_de_Gestion_de_Programas.services;

import com.santimaszong.Sistema_de_Gestion_de_Programas.controller.UserController;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.DepartamentoEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UserEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.UserMapper;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.PasswordTokenRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.UserRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.auth.AuthService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.impl.UserServiceImpl;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.ValidacionEntidades;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.GlobalExceptionHandler;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Sin contexto Spring, base, seeders ni correo; usa únicamente objetos y mocks. */
class UserValidationTest {
    private final UserRepository users = mock(UserRepository.class);
    private final UsuarioDepartamentoService departments = mock(UsuarioDepartamentoService.class);
    private final EmailService email = mock(EmailService.class);
    private final PasswordTokenRepository tokens = mock(PasswordTokenRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final AuthService auth = mock(AuthService.class);
    private final UserMapper mapper = mock(UserMapper.class);
    private final UserServiceImpl service = new UserServiceImpl(users, tokens, auth, departments, email,
            mock(ProgramaService.class), mapper, encoder, mock(com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.AreaRepository.class));

    private UserCreateDTO validRequest() {
        UserCreateDTO request = new UserCreateDTO();
        request.setNombre("María José");
        request.setRoles(Set.of(Rol.DOCENTE));
        request.setApellido("Muñoz del Río");
        request.setLegajo("00123");
        request.setEmail("ana.prueba+uno@example.test");
        return request;
    }

    private void field(UserCreateDTO request, String field, String value) {
        switch (field) {
            case "nombre" -> request.setNombre(value);
            case "apellido" -> request.setApellido(value);
            case "legajo" -> request.setLegajo(value);
            case "email" -> request.setEmail(value);
            default -> throw new AssertionError(field);
        }
    }

    @ParameterizedTest
    @CsvSource(value = {
            "nombre|''", "nombre|'   '", "nombre|Ana2", "nombre|Ana!", "nombre|Ana\tMaría",
            "apellido|''", "apellido|'   '", "apellido|Muñoz2", "apellido|Muñoz-",
            "legajo|''", "legajo|'   '", "legajo|12a", "legajo|1.2", "legajo|-12", "legajo|１２",
            "email|''", "email|'   '", "email|sin-arroba", "email|ana@", "email|ana@example",
            "email|ana..prueba@example.test", "email|.ana@example.test", "email|ana prueba@example.test"
    }, delimiter = '|')
    void rejectsInvalidFieldsBeforeAnyReadWriteOrEmail(String field, String value) {
        UserCreateDTO request = validRequest();
        field(request, field, value);
        assertThatThrownBy(() -> service.createUser(3L, request))
                .isInstanceOfSatisfying(ValidacionFormularioException.class,
                        ex -> assertThat(ex.getErrors()).containsKey(field));
        assertThatThrownBy(() -> service.updateUser(7L, 3L, request))
                .isInstanceOfSatisfying(ValidacionFormularioException.class,
                        ex -> assertThat(ex.getErrors()).containsKey(field));
        verifyNoInteractions(users, departments, email, tokens, auth, mapper, encoder);
    }

    @ParameterizedTest
    @ValueSource(strings = { "nombre", "apellido", "legajo", "email" })
    void creationRequiresEveryPersonalField(String field) {
        UserCreateDTO request = validRequest();
        field(request, field, null);
        assertThatThrownBy(() -> service.createUser(3L, request))
                .isInstanceOfSatisfying(ValidacionFormularioException.class,
                        ex -> assertThat(ex.getErrors()).containsKey(field));
        verifyNoInteractions(users, departments, email, tokens);
    }

    @Test
    void acceptsAccentsAndCombiningLettersAndTrimsWithoutLosingLeadingZeros() {
        UserCreateDTO request = validRequest();
        request.setNombre("  Mari\u0301a José  ");
        request.setApellido("  Muñoz del Río ");
        request.setLegajo(" 00123 ");
        request.setEmail(" ana.prueba+uno@example.test ");
        ValidacionEntidades.usuario(request, true);
        assertThat(request.getNombre()).isEqualTo("Mari\u0301a José");
        assertThat(request.getApellido()).isEqualTo("Muñoz del Río");
        assertThat(request.getLegajo()).isEqualTo("00123");
        assertThat(request.getEmail()).isEqualTo("ana.prueba+uno@example.test");
    }

    @Test
    void createsValidUserUsingOnlyMockedRepositoriesAndEmail() {
        UserCreateDTO request = validRequest();
        request.setNombre("  María José  ");
        request.setRoles(Set.of(Rol.DOCENTE));
        when(departments.getDeptEntityById(3L)).thenReturn(new DepartamentoEntity());
        when(users.findByLegajo("00123")).thenReturn(Optional.empty());
        when(users.save(any(UserEntity.class))).thenAnswer(invocation -> {
            UserEntity user = invocation.getArgument(0);
            assertThat(user.getNombre()).isEqualTo("María José");
            assertThat(user.getApellido()).isEqualTo("Muñoz del Río");
            assertThat(user.getLegajo()).isEqualTo("00123");
            user.setId(7L);
            return user;
        });
        when(auth.generateRawToken()).thenReturn("token-sintetico-solo-prueba");
        service.createUser(3L, request);
        verify(users).save(any(UserEntity.class));
        verify(email).sendEmailNuevoUsuario("ana.prueba+uno@example.test", "token-sintetico-solo-prueba");
    }

    @ParameterizedTest
    @ValueSource(strings = { "POST", "PUT" })
    void httpValidationReturnsFieldErrorsInsteadOfAnUnexpectedError(String method) throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(new UserController(service))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        var request = method.equals("POST") ? post("/api/departamentos/3/usuarios")
                : put("/api/departamentos/3/usuarios/7");
        mvc.perform(request.contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Ana\",\"apellido\":\"\",\"legajo\":\"abc\",\"email\":\"\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.message").value("Datos de usuario inválidos"))
                .andExpect(jsonPath("$.errors.apellido").value("El apellido es requerido"))
                .andExpect(jsonPath("$.errors.legajo").value("El legajo solo debe contener números"))
                .andExpect(jsonPath("$.errors.email").value("El correo electrónico es requerido"))
                .andExpect(jsonPath("$.errors.Error").doesNotExist());
        verifyNoInteractions(users, departments, email, tokens);
    }

    @Test
    void noPermiteCambiarLaPasswordDeOtroUsuarioAunquePuedaEditarSusDatos() throws Exception {
        var mockedService=mock(UserService.class);
        var actor=new com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO(); actor.setId(7L);
        when(mockedService.getUserByLegajo("100")).thenReturn(actor);
        var mvc=MockMvcBuilders.standaloneSetup(new UserController(mockedService)).setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(put("/api/departamentos/3/usuarios/8")
                .principal(new org.springframework.security.authentication.TestingAuthenticationToken("100","sintetico"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"Sintetica123!\"}"))
                .andExpect(status().isForbidden());
        verify(mockedService,never()).updateUser(any(),any(),any());
    }

    @Test
    void permiteCambiarLaPasswordPropia() throws Exception {
        var mockedService=mock(UserService.class);
        var actor=new com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO(); actor.setId(7L);
        when(mockedService.getUserByLegajo("100")).thenReturn(actor);
        when(mockedService.updateUser(eq(7L),eq(3L),any())).thenReturn(actor);
        var mvc=MockMvcBuilders.standaloneSetup(new UserController(mockedService)).setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(put("/api/departamentos/3/usuarios/7")
                .principal(new org.springframework.security.authentication.TestingAuthenticationToken("100","sintetico"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"Sintetica123!\"}"))
                .andExpect(status().isOk());
        verify(mockedService).updateUser(eq(7L),eq(3L),any());
    }

    @Test
    void unaPasswordVaciaNoImpideLaEdicionAutorizadaDeOtrosDatos() throws Exception {
        var mockedService=mock(UserService.class);
        var mvc=MockMvcBuilders.standaloneSetup(new UserController(mockedService)).setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(put("/api/departamentos/3/usuarios/8")
                .principal(new org.springframework.security.authentication.TestingAuthenticationToken("100","sintetico"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"Ana\",\"password\":\"   \"}"))
                .andExpect(status().isOk());
        verify(mockedService).updateUser(eq(8L),eq(3L),any());
        verify(mockedService,never()).getUserByLegajo(any());
    }
}
