package com.santimaszong.Sistema_de_Gestion_de_Programas.security;

import lombok.RequiredArgsConstructor;
import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.enums.EstadoPrograma;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Bean;
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import tools.jackson.databind.DeserializationFeature;

@Configuration
@RequiredArgsConstructor
public class ProgramaWebConfig implements WebMvcConfigurer {
    private final ProgramaContextInterceptor contexto;
    private final GestionEntidadesInterceptor gestion;

    /** Los campos enteros de los DTO rechazan decimales en lugar de truncarlos. */
    @Bean
    public static JsonMapperBuilderCustomizer enterosSinTruncamiento() {
        return builder -> builder.disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT);
    }

    @Override
    public void addFormatters(FormatterRegistry registry) {
        registry.addConverter(String.class, EstadoPrograma.class, EstadoPrograma::fromValue);
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(gestion).addPathPatterns("/api/**");
        registry.addInterceptor(contexto).addPathPatterns("/api/programas/**", "/api/departamentos/*/programas/**",
                "/api/departamentos/*/programas-coordinacion/**", "/api/departamentos/*/dashboard/**",
                "/api/areas/**", "/api/departamentos/*/areas/**", "/api/departamentos/*/mis-areas");
    }
}
