package com.rutinagym.sync.application;

import com.rutinagym.comun.EntidadDelUsuario;
import com.rutinagym.comun.RepositorioDelUsuario;
import com.rutinagym.comun.UsuarioActual;
import com.rutinagym.ejercicios.domain.EjercicioRepository;
import com.rutinagym.rutinas.domain.DiaRutinaRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.rutinas.domain.RutinaRepository;
import com.rutinagym.sesiones.domain.SerieRepository;
import com.rutinagym.sesiones.domain.SesionRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Sincronización con un teléfono: aplica lo que subió (gana la última
 * escritura) y devuelve lo que cambió desde su cursor.
 *
 * <p>Cada cambio va en su propia transacción: uno que choca con una
 * restricción no frena a los demás, vuelve como rechazo con el estado del
 * servidor. Así la cola del teléfono nunca se traba.
 */
@Service
public class SyncService {

  static final String MAS_NUEVO = "En el servidor hay un cambio más nuevo.";
  static final String INCONSISTENTE =
      "Hace referencia a algo que no existe o repite algo que tiene que ser único.";

  /** Lo referenciado primero; dentro de cada tipo, los borrados y las rutinas que dejan de ser la activa. */
  private static final Comparator<Cambio> ORDEN = Comparator.comparing(Cambio::tipo)
      .thenComparing(c -> !c.esBorrado())
      .thenComparing(c -> c.entidad() instanceof Rutina r && r.isActiva());

  private final Map<Tipo, RepositorioDelUsuario<? extends EntidadDelUsuario>> repos = new EnumMap<>(Tipo.class);
  private final UsuarioActual usuario;
  private final TransactionTemplate porCambio;
  private final TransactionTemplate lectura;

  public SyncService(
      EjercicioRepository ejercicios,
      RutinaRepository rutinas,
      DiaRutinaRepository dias,
      EjercicioEnRutinaRepository items,
      SesionRepository sesiones,
      SerieRepository series,
      UsuarioActual usuario,
      PlatformTransactionManager transacciones) {
    repos.put(Tipo.EJERCICIOS, ejercicios);
    repos.put(Tipo.RUTINAS, rutinas);
    repos.put(Tipo.DIAS, dias);
    repos.put(Tipo.EJERCICIOS_EN_RUTINA, items);
    repos.put(Tipo.SESIONES, sesiones);
    repos.put(Tipo.SERIES, series);
    this.usuario = usuario;
    porCambio = new TransactionTemplate(transacciones);
    porCambio.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    lectura = new TransactionTemplate(transacciones);
    lectura.setReadOnly(true);
  }

  /**
   * @param desde cursor del teléfono; null la primera vez (entonces vuelve todo lo vivo)
   * @param invalidos cambios que la API ya rechazó al leerlos (formato o límites)
   */
  public ResultadoSync sincronizar(Long desde, List<Cambio> cambios, List<Rechazo> invalidos) {
    var u = usuario.id();
    boolean vacio = desde == null && Boolean.TRUE.equals(lectura.execute(s -> estaVacio(u)));

    var rechazados = new ArrayList<Rechazo>();
    for (var invalido : invalidos) rechazados.add(conActual(u, invalido));
    for (var cambio : cambios.stream().sorted(ORDEN).toList()) aplicar(u, cambio).ifPresent(rechazados::add);

    return lectura.execute(s -> recolectar(u, desde, rechazados, vacio));
  }

  private boolean estaVacio(UUID u) {
    return repos.values().stream().noneMatch(r -> r.existsByUsuarioIdAndDeletedAtIsNull(u));
  }

  private Optional<Rechazo> aplicar(UUID u, Cambio cambio) {
    String motivo;
    try {
      motivo = porCambio.execute(s -> aplicarEnTransaccion(u, cambio));
    } catch (DataIntegrityViolationException e) {
      motivo = INCONSISTENTE;
    }
    return Optional.ofNullable(motivo).map(m -> conActual(u, Rechazo.sinActual(cambio.tipo(), cambio.id(), m)));
  }

  /** Devuelve el motivo si no se aplica; null si se aplicó (o no había nada que hacer). */
  private String aplicarEnTransaccion(UUID u, Cambio cambio) {
    var repo = repo(cambio.tipo());
    var existente = repo.buscar(u, cambio.id());
    if (existente.isPresent() && existente.get().esMasNuevaQue(cambio.actualizado())) return MAS_NUEVO;

    if (cambio.esBorrado()) {
      existente.filter(e -> !e.borrada()).ifPresent(e -> e.borrar(cambio.actualizado()));
    } else {
      var entidad = cambio.entidad();
      entidad.asignarA(u);
      entidad.tocar(cambio.actualizado());
      repo.save(entidad); // con el id de la app: si existía (aunque esté borrada) se actualiza
    }
    repo.flush(); // las restricciones de la base saltan acá, dentro de la transacción del cambio
    return null;
  }

  private Rechazo conActual(UUID u, Rechazo rechazo) {
    var actual = lectura.execute(s -> repo(rechazo.tipo()).buscarViva(u, rechazo.id()).orElse(null));
    return rechazo.conActual(actual);
  }

  private ResultadoSync recolectar(UUID u, Long desde, List<Rechazo> rechazados, boolean vacio) {
    long cursor = desde == null ? 0 : desde;
    long hasta = cursor;
    var cambiadas = new ArrayList<EntidadDelUsuario>();
    for (var repo : repos.values()) { // EnumMap: en el orden de las claves foráneas
      for (var entidad : repo.cambiadasDesde(u, cursor)) {
        hasta = Math.max(hasta, entidad.getChangeSeq());
        // La primera vez el teléfono no tiene nada que borrar.
        if (desde != null || !entidad.borrada()) cambiadas.add(entidad);
      }
    }
    return new ResultadoSync(hasta, cambiadas, rechazados, vacio);
  }

  @SuppressWarnings("unchecked")
  private RepositorioDelUsuario<EntidadDelUsuario> repo(Tipo tipo) {
    return (RepositorioDelUsuario<EntidadDelUsuario>) repos.get(tipo);
  }
}
