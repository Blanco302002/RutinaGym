package com.rutinagym.comun;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Reloj inyectable (como Reloj en el frontend): los tests lo fijan. */
@Configuration
public class RelojConfig {

  @Bean
  public Clock reloj() {
    return Clock.systemUTC();
  }
}
