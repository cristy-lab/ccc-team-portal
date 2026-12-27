/* CCC Team Portal My Day strings, lazily loaded with myday.js and myday.css. Spanish uses tú. */
(function (root) {
  "use strict";

  var ROWS = [
    ["md_sub", "Your houses for today and tomorrow.", "Tus casas de hoy y de mañana."],
    ["md_sub_all", "Every house on the schedule, today and tomorrow.", "Todas las casas del horario, hoy y mañana."],
    ["md_preview", "Only you can see this for now. The team does not have My Day yet.",
      "Por ahora solo tú ves esto. El equipo todavía no tiene Mi día."],
    ["md_today", "Today", "Hoy"],
    ["md_tomorrow", "Tomorrow", "Mañana"],
    ["md_count_one", "1 house", "1 casa"],
    ["md_count", "{n} houses", "{n} casas"],
    ["md_no_time", "Time not set", "Sin hora"],
    ["md_b2b", "Guest arrives same day", "Llega huésped el mismo día"],
    ["md_k_deep_clean", "Deep clean", "Limpieza profunda"],
    ["md_k_touch_up", "Touch up", "Retoque"],
    ["md_k_mid_stay", "Mid stay", "Durante la estadía"],
    ["md_k_residential", "Residential", "Residencial"],
    ["md_k_other", "Other work", "Otro trabajo"],
    ["md_with", "With", "Con"],
    ["md_alone", "On your own", "Vas por tu cuenta"],
    ["md_crew", "Cleaners", "Equipo"],
    ["md_nobody", "Nobody assigned yet", "Nadie asignado todavía"],
    ["md_region", "Region", "Región"],
    ["md_note", "Note", "Nota"],
    ["md_pay", "Your pay", "Tu pago"],
    ["md_about", "About {amount}", "Unos {amount}"],
    ["md_pay_later", "You will see it on your payment statement", "Lo verás en tu estado de pago"],
    ["md_foot", "Your pay here is an estimate. Your payment statement has the final amount. The schedule can change, so look again before you leave.",
      "Tu pago aquí es un estimado. Tu estado de pago tiene la cantidad final. El horario puede cambiar, así que revisa otra vez antes de salir."],
    ["md_none_today", "You have no houses today.", "Hoy no tienes casas."],
    ["md_none_tomorrow", "Nothing for you tomorrow yet. It shows here once the schedule is posted with your name.",
      "Todavía no tienes nada para mañana. Aparece aquí cuando se publique el horario con tu nombre."],
    ["md_none_all", "No houses on the schedule.", "No hay casas en el horario."],
    ["md_f_region", "Show region", "Mostrar región"],
    ["md_all_regions", "All regions", "Todas las regiones"],
    ["md_refresh", "Refresh", "Actualizar"],
    ["md_stale", "This may be out of date. Check your signal and tap Refresh.",
      "Esto puede no estar al día. Revisa tu señal y toca Actualizar."],
    ["md_err_closed", "This page is not open for your account.", "Esta página no está abierta para tu cuenta."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
})(window);
