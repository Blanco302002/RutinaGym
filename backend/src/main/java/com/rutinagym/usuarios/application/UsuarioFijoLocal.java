package com.rutinagym.usuarios.application;

import com.rutinagym.comun.UsuarioActual;
import com.rutinagym.usuarios.domain.Usuario;
import com.rutinagym.usuarios.domain.UsuarioRepository;
import java.time.Clock;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Perfil "local": todos los pedidos son de un usuario de desarrollo, que se
 * crea la primera vez. Se reemplaza por el usuario del token en la fase 4.
 */
@Component
@Profile("local")
public class UsuarioFijoLocal implements UsuarioActual {

  static final String EMAIL = "desarrollo@rutina.local";

  private final UsuarioRepository usuarios;
  private final Clock reloj;
  private volatile UUID id;

  public UsuarioFijoLocal(UsuarioRepository usuarios, Clock reloj) {
    this.usuarios = usuarios;
    this.reloj = reloj;
  }

  @Override
  public UUID id() {
    if (id == null) {
      id = usuarios
          .findByEmail(EMAIL)
          .orElseGet(() -> usuarios.save(new Usuario(UUID.randomUUID(), EMAIL, "Desarrollo", reloj.instant())))
          .getId();
    }
    return id;
  }
}
