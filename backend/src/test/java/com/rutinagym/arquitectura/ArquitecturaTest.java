package com.rutinagym.arquitectura;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.data.repository.Repository;

/** Las reglas de capas de docs/arquitectura.md, verificadas en cada build. */
@AnalyzeClasses(packages = "com.rutinagym", importOptions = ImportOption.DoNotIncludeTests.class)
class ArquitecturaTest {

  /** Dentro de cada feature: api → application → domain, nunca al revés. */
  @ArchTest
  static final ArchRule capas = layeredArchitecture()
      .consideringOnlyDependenciesInLayers()
      .layer("Api").definedBy("com.rutinagym.*.api..")
      .layer("Application").definedBy("com.rutinagym.*.application..")
      .layer("Domain").definedBy("com.rutinagym.*.domain..")
      .whereLayer("Api").mayNotBeAccessedByAnyLayer()
      .whereLayer("Application").mayOnlyBeAccessedByLayers("Api")
      .whereLayer("Domain").mayOnlyBeAccessedByLayers("Api", "Application");

  @ArchTest
  static final ArchRule controllersSinRepositorios = noClasses()
      .that().resideInAPackage("..api..")
      .should().dependOnClassesThat().areAssignableTo(Repository.class)
      .because("los controllers pasan siempre por un service");

  @ArchTest
  static final ArchRule dominioSinWeb = noClasses()
      .that().resideInAPackage("..domain..")
      .should().dependOnClassesThat().resideInAnyPackage("org.springframework.web..", "..api..");

  @ArchTest
  static final ArchRule comunNoConoceFeatures = noClasses()
      .that().resideInAPackage("com.rutinagym.comun..")
      .should().dependOnClassesThat()
      .resideInAnyPackage(
          "com.rutinagym.ejercicios..",
          "com.rutinagym.rutinas..",
          "com.rutinagym.sesiones..",
          "com.rutinagym.respaldo..",
          "com.rutinagym.usuarios..");

  @ArchTest
  static final ArchRule featuresSinCiclos = slices().matching("com.rutinagym.(*)..").should().beFreeOfCycles();
}
