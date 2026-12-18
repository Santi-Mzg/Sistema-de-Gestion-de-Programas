package com.santimaszong.Sistema_de_Gestion_de_Programas.security;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.repositories.*;
import jakarta.persistence.EntityNotFoundException;
import jakarta.servlet.http.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import java.util.Set;

/** Autoriza las escrituras HTTP antes de ejecutar controladores o servicios. */
@Component
@RequiredArgsConstructor
public class GestionEntidadesInterceptor implements HandlerInterceptor {
    private final ContextoPrograma contexto;
    private final AreaRepository areas;
    private final MateriaRepository materias;
    private final CarreraRepository carreras;
    private final CarreraPlanRepository planes;
    private static final Set<Rol> GESTORES=Set.of(Rol.SYSTEM_ADMIN,Rol.DIRECCION_ADMINISTRATIVA,Rol.SECRETARIA,Rol.ADMINISTRACION);
    private static final Set<Rol> GESTORES_AREA=Set.of(Rol.SYSTEM_ADMIN,Rol.DIRECCION_ADMINISTRATIVA,Rol.SECRETARIA);

    @Override
    @org.springframework.transaction.annotation.Transactional(readOnly=true)
    public boolean preHandle(HttpServletRequest req,HttpServletResponse res,Object handler) {
        if (Set.of("GET","HEAD","OPTIONS").contains(req.getMethod())) return true;
        String uri=org.springframework.web.util.UrlPathHelper.defaultInstance.getLookupPathForRequest(req);
        boolean departamento=uri.matches("/api/departamentos(?:/[^/]+(?:/cambiar_[a-z_]+)?)?");
        boolean vinculo=uri.matches("/api/departamentos/[^/]+/(usuarios|areas|carreras)(?:/[^/]+)?");
        boolean entidad=uri.matches("/api/(areas|materias|carreras)(?:/[^/]+(?:/(planes|cambiar_comision))?)?");
        if (!departamento && !vinculo && !entidad) return true;
        var auth=SecurityContextHolder.getContext().getAuthentication();
        if (auth==null) throw new AccessDeniedException("Debe iniciar sesión");
        Long dept; Rol rol;
        try { dept=Long.valueOf(req.getHeader("X-Departamento-Activo")); rol=Rol.valueOf(req.getHeader("X-Rol-Activo")); }
        catch(RuntimeException ex) { throw new AccessDeniedException("Seleccione un departamento y rol activos"); }
        var actor=contexto.exigir(auth.getName(),dept,rol);
        String[] partes=uri.split("/");
        if (departamento) {
            if (uri.endsWith("/cambiar_secretaria") && rol==Rol.DIRECCION_ADMINISTRATIVA) {
                mismoDepartamento(dept,identificador(partes[3])); return true;
            }
            exigir(rol,Set.of(Rol.SYSTEM_ADMIN)); return true;
        }
        if (vinculo) {
            mismoDepartamento(dept,identificador(partes[3]));
            boolean propio=partes[4].equals("usuarios") && partes.length==6 && req.getMethod().equals("PUT")
                    && actor.getUsuario().getId().equals(identificador(partes[5]));
            if (!propio) exigir(rol,partes[4].equals("areas") ? GESTORES_AREA : GESTORES);
            return true;
        }
        exigir(rol,partes[2].equals("areas") ? GESTORES_AREA : GESTORES);
        if (partes.length==3) return true; // Alta de materia: su área se comprueba en el controlador.
        Long id=identificador(partes[3]);
        if (partes[2].equals("areas")) mismoDepartamento(dept,areas.findById(id).orElseThrow(EntityNotFoundException::new).getDepartamento().getId());
        else if (partes[2].equals("materias")) mismoDepartamento(dept,materias.findById(id).orElseThrow(EntityNotFoundException::new).getDepartamento().getId());
        else {
            // La ruta histórica DELETE /carreras/{id}/planes recibe el identificador del plan.
            var carrera=partes.length==5 && partes[4].equals("planes") && req.getMethod().equals("DELETE")
                    ? planes.findById(id).orElseThrow(EntityNotFoundException::new).getCarrera()
                    : carreras.findById(id).orElseThrow(EntityNotFoundException::new);
            mismoDepartamento(dept,carrera.getDepartamento().getId());
            if (uri.endsWith("/cambiar_comision") && rol==Rol.ADMINISTRACION && carrera.getComision()!=null)
                throw new AccessDeniedException("Seleccione Secretaría, Dirección Administrativa o Administrador del Sistema para reemplazar la comisión");
        }
        return true;
    }
    private void exigir(Rol rol,Set<Rol> permitidos) { if (!permitidos.contains(rol)) throw new AccessDeniedException("No tiene permisos para esta operación"); }
    private Long identificador(String valor) {
        try { return Long.valueOf(valor); }
        catch (NumberFormatException ex) { throw new com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException(
                java.util.Map.of("id", "El identificador no es válido")); }
    }
    private void mismoDepartamento(Long activo,Long destino) { if (!activo.equals(destino)) throw new AccessDeniedException("La operación no corresponde al departamento activo"); }
}
