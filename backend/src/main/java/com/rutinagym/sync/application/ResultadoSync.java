package com.rutinagym.sync.application;

import com.rutinagym.comun.EntidadDelUsuario;
import java.util.List;

/**
 * Lo que vuelve al teléfono: lo que cambió después de su cursor (borrados
 * incluidos), el cursor nuevo y lo que no se pudo aplicar.
 */
public record ResultadoSync(
    long hasta, List<EntidadDelUsuario> cambiadas, List<Rechazo> rechazados, boolean servidorVacio) {}
