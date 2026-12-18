package com.santimaszong.Sistema_de_Gestion_de_Programas.controller;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.UserEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.UserService;
import lombok.extern.java.Log;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@Log
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/departamentos/{deptId}/usuarios")
    public ResponseEntity<UserResponseDTO> createUser(@PathVariable Long deptId, @RequestBody UserCreateDTO user) {
        UserResponseDTO createdUser = userService.createUser(deptId, user);

        return new ResponseEntity<>(createdUser, HttpStatus.CREATED);
    }

    @GetMapping("/usuarios/{id}")
    public ResponseEntity<UserResponseDTO> getUserById(@PathVariable Long id) {
        UserResponseDTO foundUser = userService.getUserById(id);

        return ResponseEntity.ok(foundUser);
    }
    @GetMapping("/usuarios/legajo/{legajo}")
    public ResponseEntity<UserResponseDTO> getUserByLegajo(@PathVariable String legajo) {
        UserResponseDTO foundUser = userService.getUserByLegajo(legajo);

        return ResponseEntity.ok(foundUser);
    }

    @GetMapping("/departamentos/{deptId}/usuarios")
    public ResponseEntity<Page<UserResponseDTO>> listUsersDepartamento(
            @PathVariable Long deptId,
            @AuthenticationPrincipal UserEntity auth,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Pageable pageable = PageRequest.of(page, size);
        return ResponseEntity.ok(userService.listUsersDepartamento(deptId, auth, search, pageable));
    }

    @GetMapping("/departamentos/{deptId}/usuarios/docentes")
    public List<UserResponseDTO> listDocentesDepartamento(@PathVariable Long deptId, @AuthenticationPrincipal UserEntity auth) {
        return userService.listDocentesDepartamento(deptId, auth);
    }

    @GetMapping("/departamentos/{deptId}/usuarios/secretarios")
    public List<UserResponseDTO> listCoordinadoresDepartamento(@PathVariable Long deptId, @AuthenticationPrincipal UserEntity auth) {
        return userService.listCoordinadoresDepartamento(deptId, auth);
    }

    @GetMapping("/departamentos/{deptId}/usuarios/coordinadores")
    public List<UserResponseDTO> listSecretariosDepartamento(@PathVariable Long deptId, @AuthenticationPrincipal UserEntity auth) {
        return userService.listSecretariosDepartamento(deptId, auth);
    }

    @GetMapping("/departamentos/{deptId}/usuarios/administrativos")
    public List<UserResponseDTO> listAdministrativosDepartamento(@PathVariable Long deptId, @AuthenticationPrincipal UserEntity auth) {
        return userService.listAdministrativosDepartamento(deptId, auth);
    }

    @PutMapping("/departamentos/{deptId}/usuarios/{id}")
    public ResponseEntity<UserResponseDTO> updateUser(@PathVariable Long id, @PathVariable Long deptId, @RequestBody UserCreateDTO user,
            org.springframework.security.core.Authentication auth) {
        if (user.getPassword() != null && !user.getPassword().isBlank()) {
            UserResponseDTO actor = auth == null ? null : userService.getUserByLegajo(auth.getName());
            if (actor == null || !id.equals(actor.getId()))
                throw new org.springframework.security.access.AccessDeniedException("La contraseña solo puede cambiarse desde el perfil propio");
        }
        UserResponseDTO updatedUser = userService.updateUser(id, deptId, user);

        return new ResponseEntity<>(updatedUser, HttpStatus.OK);
    }

    @DeleteMapping("/departamentos/{deptId}/usuarios/{id}")
    public ResponseEntity<Void> deleteUserFromDepartamento(@PathVariable Long id, @PathVariable Long deptId) {
        userService.deleteUserFromDepartamento(id, deptId);

        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
