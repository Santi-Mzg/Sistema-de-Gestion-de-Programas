package com.santimaszong.Sistema_de_Gestion_de_Programas.util;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.area.AreaCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.departamento.DepartamentoCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.materia.MateriaCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.carrera.*;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.dto.user.UserCreateDTO;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.Rol;
import com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception.ValidacionFormularioException;
import java.net.URI;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;
import java.util.regex.Pattern;

/** Reglas de entrada compartidas por alta y edición; los campos omitidos se conservan. */
public final class ValidacionEntidades {
    private static final Pattern NOMBRE = Pattern.compile("\\p{L}[\\p{L}\\p{M}]*(?: +\\p{L}[\\p{L}\\p{M}]*)*");
    private static final Pattern LEGAJO = Pattern.compile("[0-9]+");
    // Mismo formato práctico que z.string().email() en el frontend.
    private static final Pattern EMAIL = Pattern.compile(
            "^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$");

    private ValidacionEntidades() {}

    private static boolean emailValido(String valor) { return valor != null && EMAIL.matcher(valor).matches(); }

    /** Valida antes de cualquier escritura. En edición conserva los campos omitidos. */
    public static void usuario(UserCreateDTO datos, boolean creacion) {
        Map<String, String> errores = new LinkedHashMap<>();
        if (creacion && (datos.getRoles() == null || datos.getRoles().isEmpty()
                || datos.getRoles().stream().anyMatch(rol -> rol != Rol.ADMINISTRACION && rol != Rol.DOCENTE)))
            errores.put("roles", "Seleccione al menos un rol: Administración o Docente");
        validarCampoUsuario(errores, "nombre", datos.getNombre(), creacion, "El nombre es requerido", NOMBRE,
                "El nombre solo debe contener letras y espacios", 100);
        validarCampoUsuario(errores, "apellido", datos.getApellido(), creacion, "El apellido es requerido", NOMBRE,
                "El apellido solo debe contener letras y espacios", 100);
        validarCampoUsuario(errores, "legajo", datos.getLegajo(), creacion, "El legajo es requerido", LEGAJO,
                "El legajo solo debe contener números", 0);
        validarCampoUsuario(errores, "email", datos.getEmail(), creacion, "El correo electrónico es requerido", EMAIL,
                "Ingresa un correo electrónico válido", 254);
        if (datos.getNombre()!=null && !errores.containsKey("nombre") && datos.getNombre().strip().length()<3)
            errores.put("nombre","El nombre debe tener al menos 3 caracteres");
        if (datos.getApellido()!=null && !errores.containsKey("apellido") && datos.getApellido().strip().length()<2)
            errores.put("apellido","El apellido debe tener al menos 2 caracteres");
        if (!errores.isEmpty()) throw ValidacionFormularioException.usuario(errores);

        if (datos.getNombre() != null) datos.setNombre(datos.getNombre().strip());
        if (datos.getApellido() != null) datos.setApellido(datos.getApellido().strip());
        if (datos.getLegajo() != null) datos.setLegajo(datos.getLegajo().strip());
        if (datos.getEmail() != null) datos.setEmail(datos.getEmail().strip());
    }

    private static void validarCampoUsuario(Map<String, String> errores, String campo, String valor, boolean requerido,
                                           String mensajeRequerido, Pattern patron, String mensajeFormato, int maximo) {
        if (valor == null && !requerido) return;
        String texto = valor == null ? "" : valor.strip();
        if (texto.isBlank()) errores.put(campo, mensajeRequerido);
        else if (maximo > 0 && texto.length() > maximo)
            errores.put(campo, "El " + campo + " no puede superar los " + maximo + " caracteres");
        else if (!patron.matcher(texto).matches()) errores.put(campo, mensajeFormato);
    }
    private static void texto(Map<String,String> e, String campo, String valor, boolean requerido,
                              int minimo, int maximo, Consumer<String> guardar) {
        if (valor == null && !requerido) return;
        String limpio = valor == null ? "" : valor.strip();
        if (limpio.length() < minimo) e.put(campo, limpio.isBlank() ? "Este campo es obligatorio" : "Debe tener al menos " + minimo + " caracteres");
        else if (limpio.length() > maximo) e.put(campo, "No puede superar los " + maximo + " caracteres");
        guardar.accept(limpio);
    }
    private static void comprobar(Map<String,String> e) { if (!e.isEmpty()) throw new ValidacionFormularioException(e); }
    public static void departamento(DepartamentoCreateDTO d, boolean nuevo) {
        Map<String,String> e = new LinkedHashMap<>();
        texto(e,"nombre",d.getNombre(),nuevo,3,100,d::setNombre);
        texto(e,"email",d.getEmail(),nuevo,1,254,d::setEmail);
        if (d.getEmail()!=null && !emailValido(d.getEmail())) e.put("email","Ingresa un correo electrónico válido");
        texto(e,"direccion",d.getDireccion(),nuevo,0,255,d::setDireccion);
        texto(e,"telefono",d.getTelefono(),nuevo,0,30,d::setTelefono);
        texto(e,"sitioWeb",d.getSitioWeb(),false,0,2048,d::setSitioWeb);
        if (d.getSitioWeb()!=null && !d.getSitioWeb().isEmpty()) {
            try { URI u=URI.create(d.getSitioWeb());
                if (!("http".equalsIgnoreCase(u.getScheme()) || "https".equalsIgnoreCase(u.getScheme())) || u.getHost()==null) throw new IllegalArgumentException();
            } catch (IllegalArgumentException ex) { e.put("sitioWeb","Ingrese una URL válida que comience con http:// o https://"); }
        }
        comprobar(e);
    }
    public static void area(AreaCreateDTO d, boolean nuevo) {
        Map<String,String> e=new LinkedHashMap<>(); texto(e,"nombre",d.getNombre(),nuevo,1,100,d::setNombre); comprobar(e);
    }
    public static void materia(MateriaCreateDTO d, boolean nuevo) {
        Map<String,String> e=new LinkedHashMap<>();
        texto(e,"nombre",d.getNombre(),nuevo,1,100,d::setNombre);
        texto(e,"codigo",d.getCodigo(),nuevo,1,20,d::setCodigo);
        if ((nuevo || d.getAreaId()!=null) && (d.getAreaId()==null || d.getAreaId()<=0)) e.put("areaId","Debe seleccionar un área");
        comprobar(e);
    }
    public static void carrera(CarreraCreateDTO d, boolean nuevo) {
        Map<String,String> e=new LinkedHashMap<>();
        texto(e,"nombre",d.getNombre(),nuevo,1,100,d::setNombre);
        texto(e,"duracion",d.getDuracion(),nuevo,1,10,d::setDuracion);
        if (d.getDuracion()!=null && !enteroPositivo(d.getDuracion())) e.put("duracion","La duración debe ser un número entero mayor que cero");
        if (nuevo) validarPlan(e,d.getPlanAnio(),d.getPlanVersion(),"planAnio","planVersion");
        comprobar(e);
    }
    private static boolean enteroPositivo(String valor) {
        try { return valor.matches("[0-9]+") && Integer.parseInt(valor)>0; } catch(NumberFormatException ex) { return false; }
    }
    private static void validarPlan(Map<String,String> e,String anio,Integer version,String campoAnio,String campoVersion) {
        if (anio==null || !anio.matches("[0-9]{4}") || Integer.parseInt(anio)<2000 || Integer.parseInt(anio)>Year.now().getValue()) e.put(campoAnio,"Seleccione un año entre 2000 y el actual");
        if (version==null || version<=0) e.put(campoVersion,"La versión debe ser un número entero mayor que cero");
    }
    public static void plan(CarreraPlanCreateDTO d) {
        Map<String,String> e=new LinkedHashMap<>(); validarPlan(e,d.getAnio(),d.getVersion(),"anio","version"); comprobar(e);
    }
}
