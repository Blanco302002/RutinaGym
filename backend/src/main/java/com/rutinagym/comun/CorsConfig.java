package com.rutinagym.comun;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * La app se sirve desde otro origen que la API: solo los orígenes de
 * CORS_ORIGINS (separados por coma) pueden llamarla desde el navegador.
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

  private final String[] origenes;

  public CorsConfig(@Value("${app.cors.origenes:}") String[] origenes) {
    this.origenes = origenes;
  }

  @Override
  public void addCorsMappings(CorsRegistry registro) {
    if (origenes.length == 0) return;
    registro.addMapping("/api/**")
        .allowedOrigins(origenes)
        .allowedMethods("GET", "POST", "PUT", "DELETE")
        .maxAge(3600);
  }
}
