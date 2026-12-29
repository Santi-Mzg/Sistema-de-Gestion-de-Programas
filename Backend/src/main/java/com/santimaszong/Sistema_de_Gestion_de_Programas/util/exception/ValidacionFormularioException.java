package com.santimaszong.Sistema_de_Gestion_de_Programas.util.exception;

import java.util.Map;

public class ValidacionFormularioException extends RuntimeException {
    private final Map<String, String> errors;
    private final String responseMessage;

    public ValidacionFormularioException(Map<String, String> errors) {
        this(errors, "Revise los campos indicados", "Revise los campos indicados");
    }

    private ValidacionFormularioException(Map<String, String> errors, String message, String responseMessage) {
        super(message);
        this.errors = Map.copyOf(errors);
        this.responseMessage = responseMessage;
    }

    public static ValidacionFormularioException usuario(Map<String, String> errors) {
        return new ValidacionFormularioException(errors, "Revise los datos del usuario", "Datos de usuario inválidos");
    }

    public Map<String, String> getErrors() { return errors; }
    public String getResponseMessage() { return responseMessage; }
}
