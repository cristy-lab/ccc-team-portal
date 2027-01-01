/* CCC Team Portal Inspections strings, lazily loaded with inspections.js and inspections.css.
 * Contract: docs/API.md section 24.
 *
 * Fetched only by a supervisor, the office and the owner when they open the Inspections tile. Copy rules,
 * the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash. New Spanish copy uses
 * tú. tests/web/inspections.html checks both languages.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["in_sub", "Yours for today and tomorrow.", "Las tuyas de hoy y de mañana."],
    ["in_sub_all", "Every region, today and tomorrow.", "Todas las regiones, hoy y mañana."],
    ["in_today", "Today", "Hoy"],
    ["in_tomorrow", "Tomorrow", "Mañana"],
    ["in_today_none", "No inspections today.", "Hoy no hay inspecciones."],
    ["in_tomorrow_none", "No inspections tomorrow yet.", "Mañana todavía no hay inspecciones."],
    ["in_unit", "Unit", "Unidad"],
    ["in_region", "Region", "Región"],
    ["in_supervisor", "Supervisor", "Supervisor"],
    ["in_unassigned", "Not assigned", "Sin asignar"],
    ["in_window", "Same day window", "Horario del mismo día"],
    ["in_window_v", "{a} start, {b} latest start", "Inicio {a}, a más tardar {b}"],
    ["in_time", "Scheduled time", "Hora programada"],
    ["in_st_scheduled", "Scheduled", "Programada"],
    ["in_st_in_progress", "In progress", "En curso"],
    ["in_st_completed", "Completed", "Completada"],
    ["in_open", "Open in Breezeway", "Abrir en Breezeway"],
    ["in_no_link", "This one has no Breezeway link yet.", "Esta todavía no tiene enlace de Breezeway."],
    ["in_empty_title", "You are all clear", "No tienes pendientes"],
    ["in_empty", "You have no inspections assigned for today or tomorrow. The list updates every evening.",
      "No tienes inspecciones asignadas para hoy ni para mañana. La lista se actualiza cada noche."],
    ["in_empty_all_title", "Nothing to show", "Nada que mostrar"],
    ["in_empty_all", "There are no inspections for today or tomorrow with this choice.",
      "No hay inspecciones para hoy ni para mañana con esta selección."],
    ["in_f_region", "Filter by region", "Filtrar por región"],
    ["in_f_supervisor", "Filter by supervisor", "Filtrar por supervisor"],
    ["in_f_all_regions", "All regions", "Todas las regiones"],
    ["in_f_all_people", "All supervisors", "Todos los supervisores"],
    ["in_pg_title", "Today's progress", "Avance de hoy"],
    ["in_pg_of", "{a} of {b} done", "{a} de {b} listas"],
    ["in_pg_done", "{n} done", "Listas: {n}"],
    ["in_pg_going", "{n} in progress", "En curso: {n}"],
    ["in_pg_late", "{n} overdue", "Atrasadas: {n}"],
    ["in_st_late", "Overdue", "Atrasada"],
    ["in_pg_all", "{n} inspections today", "{n} inspecciones hoy"],
    ["in_pg_mine", "You have {n} inspections today", "Tienes {n} inspecciones hoy"],
    ["in_pg_all_1", "1 inspection today", "1 inspección hoy"],
    ["in_late", "You have {n} overdue inspections. You need to complete them now.", "Tienes {n} inspecciones atrasadas. Tienes que completarlas ahora."],
    ["in_late_1", "You have 1 overdue inspection. You need to complete it now.", "Tienes 1 inspección atrasada. Tienes que completarla ahora."],
    ["in_late_all", "Overdue inspections still need to be completed today.", "Las inspecciones atrasadas todavía tienen que completarse hoy."],
    ["in_pg_left", "{n} not started", "Sin empezar: {n}"],
    ["in_refresh", "Refresh", "Actualizar"],
    ["in_stale", "This may be out of date. Check your signal and tap Refresh.",
      "Esto puede no estar al día. Revisa tu señal y toca Actualizar."],
    ["in_err_closed", "This page is not open for your account.", "Esta página no está abierta para tu cuenta."],
    // The supervisor scorecard (Cristy, December 31, 2026). "Supervisor is under review" is her wording.
    ["in_sc_title", "Supervisor scorecard", "Calificación de supervisores"],
    ["in_sc_sub", "Inspections completed in Breezeway, last {n} days and today.", "Inspecciones completadas en Breezeway, últimos {n} días y hoy."],
    ["in_sc_k_green", "90% to 100%", "De 90% a 100%"],
    ["in_sc_k_yellow", "75% to 89%", "De 75% a 89%"],
    ["in_sc_k_red", "Below 75%", "Menos de 75%"],
    ["in_sc_of", "{a} of {b} completed.", "{a} de {b} completadas."],
    ["in_sc_untracked", "{n} not counted, they have no Breezeway task.", "{n} sin contar, no tienen tarea en Breezeway."],
    ["in_sc_none", "No grade yet", "Sin calificación"],
    ["in_sc_review", "Supervisor is under review", "Supervisor en revisión"],
    ["in_sc_away", "On vacation", "De vacaciones"],
    ["in_sc_away_note", "Supervisor is on vacation. This score does not count.", "El supervisor está de vacaciones. Esta calificación no cuenta."],
    // The clean at the home (Cristy, December 30, 2026). Breezeway has no percent, so it reads "about".
    ["in_cl_label", "Clean", "Limpieza"],
    ["in_cl_not_started", "Not started yet", "Todavía no empieza"],
    ["in_cl_pct", "About {n}% done", "Cerca del {n}%"],
    ["in_cl_going", "In progress", "En curso"],
    ["in_cl_going_t", "In progress, started {t} ago", "En curso, empezó hace {t}"],
    ["in_cl_started", "Started {t} ago.", "Empezó hace {t}."],
    ["in_cl_estimate", "An estimate, from the time this home usually takes.", "Es un cálculo, según lo que suele tardar esta casa."],
    ["in_cl_done", "Finished", "Terminada"],
    ["in_cl_done_t", "Finished, {t}", "Terminada, {t}"],
    ["in_cl_go", "You can head over.", "Ya puedes ir."],
    ["in_cl_none", "No clean found for this home today. Check with the back office.", "No aparece limpieza para esta casa hoy. Consulta con la oficina."],
    ["in_cl_unknown", "No live information. Check with the back office.", "Sin información por ahora. Consulta con la oficina."],
    ["in_cl_checked", "Updated {t}", "Actualizado {t}"],
    ["in_cl_m", "{m} min", "{m} min"],
    ["in_cl_h", "{h} h", "{h} h"],
    ["in_cl_hm", "{h} h {m} min", "{h} h {m} min"]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_INSPECTIONS_I18N = ROWS; // tests/web/inspections.html reads this to check both languages
})(window);
