package com.rutinagym.comun;

import java.util.UUID;

/**
 * Quién hace el pedido. Los services dependen de esta interfaz y no de cómo se
 * identifica: hoy un usuario de desarrollo fijo (perfil local); en la fase 4,
 * el que viene en el token de Google.
 */
@FunctionalInterface
public interface UsuarioActual {
  UUID id();
}
