package com.rutinagym;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.rutinagym.comun.RepositorioDelUsuario;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

/** Valores fijos para tests deterministas. */
public final class Fijos {

  public static final Instant AHORA = Instant.parse("2026-12-04T12:00:00Z");
  public static final Clock RELOJ = Clock.fixed(AHORA, ZoneOffset.UTC);
  public static final UUID USUARIO = UUID.fromString("00000000-0000-0000-0000-0000000000a1");
  public static final UUID OTRO_USUARIO = UUID.fromString("00000000-0000-0000-0000-0000000000b2");

  private Fijos() {}

  /** Un repositorio simulado cuyos métodos default (buscar, buscarViva) son los reales. */
  public static <R extends RepositorioDelUsuario<?>> R repositorio(Class<R> tipo) {
    R repo = mock(tipo);
    when(repo.buscar(any(), any())).thenCallRealMethod();
    when(repo.buscarViva(any(), any())).thenCallRealMethod();
    return repo;
  }
}
