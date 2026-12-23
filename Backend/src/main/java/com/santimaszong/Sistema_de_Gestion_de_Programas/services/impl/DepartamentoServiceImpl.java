package com.santimaszong.Sistema_de_Gestion_de_Programas.services.impl;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.area.AreaResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.carrera.CarreraResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.departamento.DepartamentoCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.departamento.DepartamentoUpdateCargoDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.materia.MateriaResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.departamento.DepartamentoResponseDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.mappers.extensions.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.DepartamentoRepository;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.UsuarioDepartamentoService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.DepartamentoService;
import com.santimaszong.Sistema_de_Gestion_de_Programas.services.email.EmailService;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class DepartamentoServiceImpl implements DepartamentoService {

    private final DepartamentoRepository departamentoRepository;
    private final UsuarioDepartamentoService userDptoService;
    private final DepartamentoMapper departamentoMapper;
    private final EmailService emailService;


    public DepartamentoServiceImpl(DepartamentoRepository departamentoRepository, UsuarioDepartamentoService userDptoService, DepartamentoMapper departamentoMapper, EmailService emailService) {
        this.departamentoRepository = departamentoRepository;
        this.userDptoService = userDptoService;
        this.departamentoMapper = departamentoMapper;
        this.emailService = emailService;
    }


    @Override
    @Transactional
    public DepartamentoResponseDTO createDepartamento(DepartamentoCreateDTO departamentoDTO) {
        com.santimaszong.Sistema_de_Gestion_de_Programas.util.ValidacionEntidades.departamento(departamentoDTO, true);
        DepartamentoEntity existingDepartamento = departamentoMapper.toEntity(departamentoDTO);
        DepartamentoEntity createdDepartamentoEntity = departamentoRepository.save(existingDepartamento);

        return departamentoMapper.toDTO(createdDepartamentoEntity);
    }

    @Override
    @Transactional(readOnly = true)
    public DepartamentoResponseDTO getDepartamentoById(Long id) {
        DepartamentoEntity foundDepartamento = departamentoRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));

        return departamentoMapper.toDTO(foundDepartamento);
    }

    @Override
    @Transactional(readOnly = true)
    public DepartamentoEntity getEntityById(Long id) {
        return departamentoRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));
    }

    @Override
    @Transactional(readOnly = true)
    public List<DepartamentoResponseDTO> listDepartamentos() {
        List<DepartamentoEntity> departamentos = departamentoRepository.findAll();
        return departamentos.stream()
                .map(departamentoMapper::toDTO)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<DepartamentoEntity> listEntities() {
        return departamentoRepository.findAll();
    }


    @Override
    @Transactional
    public DepartamentoResponseDTO updateDepartamento(Long id, DepartamentoCreateDTO departamentoDTO) {
        com.santimaszong.Sistema_de_Gestion_de_Programas.util.ValidacionEntidades.departamento(departamentoDTO, false);

        return departamentoRepository.findById(id).map(existingDepartamento -> {
                    Optional.ofNullable(departamentoDTO.getNombre()).ifPresent(existingDepartamento::setNombre);
                    Optional.ofNullable(departamentoDTO.getDireccion()).ifPresent(existingDepartamento::setDireccion);
                    Optional.ofNullable(departamentoDTO.getTelefono()).ifPresent(existingDepartamento::setTelefono);
                    Optional.ofNullable(departamentoDTO.getEmail()).ifPresent(existingDepartamento::setEmail);
                    Optional.ofNullable(departamentoDTO.getSitioWeb()).ifPresent(existingDepartamento::setSitioWeb);
                    Optional.ofNullable(departamentoDTO.getSitioWeb()).ifPresent(existingDepartamento::setSitioWeb);

                    DepartamentoEntity savedDepartamentoEntity = departamentoRepository.save(existingDepartamento);

                    return departamentoMapper.toDTO(savedDepartamentoEntity);
                }).orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));
    }

    @Override
    @Transactional
    public void updateSecretaria(Long id, DepartamentoUpdateCargoDTO departamentoDTO) {

        DepartamentoEntity dpto = departamentoRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));

        Long nuevaSecretariaId = departamentoDTO.getUsuarioId();
        if (nuevaSecretariaId != null && dpto.getSecretaria() != null
                && nuevaSecretariaId.equals(dpto.getSecretaria().getUsuario().getId())) return;

        if (nuevaSecretariaId == null || nuevaSecretariaId <= 0) {
            throw new com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException(
                    java.util.Map.of("usuarioId", "Seleccione un usuario válido"));
        }

        UsuarioDepartamentoEntity udeViejaSecretaria = dpto.getUsuarios().stream()
                .filter(ude -> ude.getRoles().contains(Rol.SECRETARIA))
                .findFirst()
                .orElse(null);

        dpto.getUsuarios().forEach(ude -> { // Elimina secretario anterior
            ude.getRoles().remove(Rol.SECRETARIA);
        });

        UsuarioDepartamentoEntity udeNuevoSecretario = userDptoService.findByUsuarioIdAndDepartamentoId(nuevaSecretariaId, id);
        if (!udeNuevoSecretario.isActivo()) {
            throw new IllegalStateException("El usuario no se encuentra activo en el departamento");
        }
        udeNuevoSecretario.getRoles().add(Rol.SECRETARIA);

        userDptoService.save(udeNuevoSecretario);

        emailService.sendEmailAsignacionCargo(udeNuevoSecretario.getEmail(), udeNuevoSecretario.getUsuario(), "Secretaría Académica", "Departamento", dpto.getNombre());
        if(udeViejaSecretaria != null && !udeViejaSecretaria.getUsuario().getId().equals(nuevaSecretariaId)) {
            emailService.sendEmailRemocionCargo(udeViejaSecretaria.getEmail(), udeViejaSecretaria.getUsuario(), "Secretaría Académica", "Departamento", dpto.getNombre());
        }
    }

    @Override
    @Transactional
    public void updateDireccionAdministrativa(Long id, DepartamentoUpdateCargoDTO departamentoDTO) {

        DepartamentoEntity dpto = departamentoRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));

        Long nuevaDireccionId = departamentoDTO.getUsuarioId();
        if (nuevaDireccionId != null && dpto.getDireccionAdministrativa() != null
                && nuevaDireccionId.equals(dpto.getDireccionAdministrativa().getUsuario().getId())) return;

        if (nuevaDireccionId == null || nuevaDireccionId <= 0) {
            throw new com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException(
                    java.util.Map.of("usuarioId", "Seleccione un usuario válido"));
        }

        UsuarioDepartamentoEntity udeViejaDireccion = dpto.getUsuarios().stream()
                .filter(ude -> ude.getRoles().contains(Rol.DIRECCION_ADMINISTRATIVA))
                .findFirst()
                .orElse(null);

        dpto.getUsuarios().forEach(ude -> { // Elimina direccion anterior
            ude.getRoles().remove(Rol.DIRECCION_ADMINISTRATIVA);
        });

        UsuarioDepartamentoEntity udeNuevaDireccion = userDptoService.findByUsuarioIdAndDepartamentoId(nuevaDireccionId, id);
        if (!udeNuevaDireccion.isActivo()) {
            throw new IllegalStateException("El usuario no se encuentra activo en el departamento");
        }
        udeNuevaDireccion.getRoles().add(Rol.DIRECCION_ADMINISTRATIVA);

        userDptoService.save(udeNuevaDireccion);

        emailService.sendEmailAsignacionCargo(udeNuevaDireccion.getEmail(), udeNuevaDireccion.getUsuario(), "Dirección Administrativa", "Departamento", dpto.getNombre());
        if(udeViejaDireccion != null && !udeViejaDireccion.getUsuario().getId().equals(nuevaDireccionId)) {
            emailService.sendEmailRemocionCargo(udeViejaDireccion.getEmail(), udeViejaDireccion.getUsuario(), "Dirección Administrativa", "Departamento", dpto.getNombre());
        }
    }

    @Override
    @Transactional
    public DepartamentoResponseDTO updateAdministracionDepartamento(Long id, DepartamentoCreateDTO departamentoDTO) {
            return null;
//        return departamentoRepository.findById(id).map(existingDepartamento -> {
//            Optional.ofNullable(departamentoDTO.getAdministracionIds()).ifPresent(administracionIds -> {
//                List<UserEntity> administracion = userService.findAllById(administracionIds);
//
//                if (departamentoDTO.getAdministracionIds().size() != administracion.size()) {
//                    throw new EntityNotFoundException("Uno o más Administrativos no fueron encontrados. Por favor, verifique los IDs.");
//                }
//
//                existingDepartamento.setAdministracion(administracion);
//            });
//
//            DepartamentoEntity savedDepartamentoEntity = departamentoRepository.save(existingDepartamento);
//
//            return departamentoMapper.toDTO(savedDepartamentoEntity);
//        }).orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));
    }

    @Override
    @Transactional
    public void deleteDepartamento(Long id) {
        DepartamentoEntity departamento = departamentoRepository.findForUpdateById(id)
                .orElseThrow(() -> new EntityNotFoundException("Departamento no existente"));
        List<String> dependencias = new java.util.ArrayList<>();
        if (!departamento.getAreas().isEmpty()) dependencias.add("áreas");
        if (!departamento.getMaterias().isEmpty()) dependencias.add("materias");
        if (!departamento.getCarreras().isEmpty()) dependencias.add("carreras");
        if (!departamento.getUsuarios().isEmpty()) dependencias.add("usuarios, incluidos los dados de baja");
        if (!dependencias.isEmpty()) {
            throw new IllegalStateException("No se puede eliminar el departamento porque tiene entidades relacionadas: "
                    + String.join(", ", dependencias) + ". Primero debe resolver estas dependencias sin borrar información histórica.");
        }
        departamentoRepository.delete(departamento);
    }

}
