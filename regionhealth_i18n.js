/* CCC Team Portal "Region Health" strings (December 21, 2026), EN and ES. docs/region-health.md. */
(function (root) {
  "use strict";

  var ROWS = [
    ["rh_title", "Region Health", "Salud Regional"],
    ["rh_sub",
      "How every region is doing, from staffing and from what the team reports in Slack.",
      "Cómo va cada región, según el personal y lo que el equipo reporta en Slack."],
    ["rh_updated", "Updated {date}", "Actualizado {date}"],
    ["rh_window", "Last {n} days", "Últimos {n} días"],
    ["rh_sample", "Sample data", "Datos de ejemplo"],
    ["rh_sample_note",
      "These are sample numbers. The real ones show here after the first daily scan.",
      "Estos son números de ejemplo. Los reales se verán aquí después del primer escaneo diario."],
    ["rh_sample_offline",
      "The live numbers could not be loaded, so these are sample numbers.",
      "No se pudieron cargar los números del día, así que estos son números de ejemplo."],
    ["rh_loading", "Loading Region Health", "Cargando la Salud Regional"],
    ["rh_empty", "No regions to show yet.", "Todavía no hay regiones para mostrar."],
    ["rh_summary", "Regions by color", "Regiones por color"],
    ["rh_regions", "Regions", "Regiones"],

    // The colors, always written next to their shape.
    ["rh_green", "Green", "Verde"],
    ["rh_yellow", "Yellow", "Amarillo"],
    ["rh_red", "Red", "Rojo"],
    ["rh_score", "Score", "Puntaje"],
    ["rh_of_100", "of 100", "de 100"],
    ["rh_gauge_label", "{region}: score {score} of 100, {color}", "{region}: puntaje {score} de 100, {color}"],

    // The five levers.
    ["rh_levers", "What sets the color", "Qué define el color"],
    ["rh_lv_staffing", "Staffing", "Personal"],
    ["rh_lv_guest", "Guest satisfaction", "Satisfacción de huéspedes"],
    ["rh_lv_recleans", "Recleans", "Relimpiezas"],
    ["rh_lv_complaints", "Client complaints", "Quejas de clientes"],
    ["rh_lv_inspections", "Inspections Completed", "Inspecciones Completadas"],
    ["rh_insp_n", "{c} of {n} completed", "{c} de {n} completadas"],
    ["rh_insp_1", "{c} of 1 completed", "{c} de 1 completada"],
    ["rh_insp_0", "None scheduled", "Ninguna programada"],
    ["rh_insp_none", "Not reported yet", "Aún no reportado"],
    ["rh_do_n", "Complete the {n} missed inspections in Breezeway", "Completa las {n} inspecciones pendientes en Breezeway"],
    ["rh_do_1", "Complete the 1 missed inspection in Breezeway", "Completa 1 inspección pendiente en Breezeway"],
    ["rh_do_0", "Keep every scheduled inspection completed in Breezeway", "Mantén completas todas las inspecciones programadas en Breezeway"],
    ["rh_st_ok", "Fully staffed", "Personal completo"],
    ["rh_st_tight", "Tight", "Personal justo"],
    ["rh_st_understaffed", "Understaffed", "Falta personal"],
    ["rh_st_unknown", "Not reported", "Sin reporte"],
    ["rh_st_staffed", "Staffed", "Con personal"],
    ["rh_st_overstaffed", "Overstaffed", "Personal de sobra"],
    ["rh_staff_for", "Set staffing for {region}", "Elegir el personal de {region}"],
    ["rh_staff_saving", "Saving...", "Guardando..."],
    ["rh_staff_err", "Could not save. Try again.", "No se pudo guardar. Inténtalo otra vez."],
    ["rh_spots_1", "1 open spot", "1 puesto abierto"],
    ["rh_spots_n", "{n} open spots", "{n} puestos abiertos"],
    ["rh_count_0", "None this week", "Cero esta semana"],
    ["rh_count_n", "{n} this week", "{n} esta semana"],
    ["rh_pts", "{n} points off", "{n} puntos menos"],
    ["rh_pts_1", "1 point off", "1 punto menos"],
    ["rh_pts_0", "No points off", "Sin puntos menos"],
    ["rh_forced_red", "Understaffed turns the region Red", "La falta de personal pone la región en Rojo"],
    ["rh_capped", "Tight staffing keeps it out of Green", "Con personal justo no llega a Verde"],
    ["rh_inc_title", "What happened this week ({n})", "Qué pasó esta semana ({n})"],
    ["rh_miss_title", "Inspections missed this week ({n})", "Inspecciones perdidas esta semana ({n})"],
    ["rh_miss_part", "Showing {n} of {m}", "Se muestran {n} de {m}"],
    ["rh_miss_who", "Responsible:", "Responsable:"],
    ["rh_miss_none", "Unassigned", "Sin asignar"],
    ["rh_miss_open", "Open in Breezeway", "Abrir en Breezeway"],
    ["rh_k_reclean", "Reclean", "Relimpieza"],
    ["rh_k_guest_complaint", "Guest issue", "Problema de huésped"],
    ["rh_k_client_complaint", "Client complaint", "Queja de cliente"],

    // What's needed to get to Green, on the same page as the gauges.
    ["rh_path_title", "What's needed to get to Green", "Qué se necesita para llegar a Verde"],
    ["rh_path_sub",
      "Regions that are not Green yet come first, with their next steps. Green regions show what keeps them there.",
      "Primero van las regiones que aún no están en Verde, con sus próximos pasos. Las que están en Verde muestran cómo seguir así."],
    ["rh_to_green", "To get to Green", "Para llegar a Verde"],
    ["rh_keep_green", "To stay Green", "Para seguir en Verde"],
    ["rh_no_steps", "Nothing listed yet.", "Todavía no hay pasos."],

    // How the colors work.
    ["rh_legend_title", "How the colors work", "Cómo funcionan los colores"],
    ["rh_legend_green", "{g} or more. The region is in good shape.", "{g} o más. La región va bien."],
    ["rh_legend_yellow", "{y} to {g1}. Keep an eye on it and close out what is open.",
      "De {y} a {g1}. Hay que estar pendiente y cerrar lo que está abierto."],
    ["rh_legend_red", "Below {y}, or understaffed. The region needs help now.",
      "Menos de {y}, o falta personal. La región necesita ayuda ahora."],
    ["rh_legend_start", "Every region starts at 100 for the last {n} days. Each lever takes points away:",
      "Cada región empieza en 100 por los últimos {n} días. Cada factor resta puntos:"],
    ["rh_legend_lever", "{per} points for each one, up to {max}", "{per} puntos por cada caso, hasta {max}"],
    ["rh_legend_insp", "{per} points for each one missed, up to {max}", "{per} puntos por cada una sin completar, hasta {max}"],
    ["rh_legend_tight", "Tight staffing takes {n} points, and the region cannot be Green.",
      "El personal justo resta {n} puntos, y la región no puede estar en Verde."],
    ["rh_legend_under", "Understaffed makes the region Red, whatever the rest says.",
      "La falta de personal pone la región en Rojo, sin importar lo demás."],
    ["rh_legend_slack",
      "Every day the office scan reads the team's Slack channels for unhappy guests, recleans and client complaints. Inspections come from Breezeway. Old reports drop off after {n} days.",
      "Cada día, el escaneo de la oficina revisa los canales de Slack del equipo en busca de huéspedes inconformes, relimpiezas y quejas de clientes. Las inspecciones vienen de Breezeway. Los reportes viejos salen después de {n} días."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_RH_I18N = ROWS; // tests/web/regionhealth.html reads this to check both languages
})(window);
