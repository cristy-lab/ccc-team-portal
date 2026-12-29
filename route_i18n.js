/* CCC Team Portal My Route strings, lazily loaded with route.js and route.css. Spanish uses tú. */
(function (root) {
  "use strict";

  var ROWS = [
    ["rt_sub", "Your stops, how far apart they are, and directions.", "Tus paradas, qué tan lejos están y cómo llegar."],
    ["rt_preview", "Only you can see this for now. The team does not have My Route yet.",
      "Por ahora solo tú ves esto. El equipo todavía no tiene Mi ruta."],
    ["rt_day", "Day", "Día"],
    ["rt_today", "Today", "Hoy"],
    ["rt_tomorrow", "Tomorrow", "Mañana"],
    ["rt_who", "Whose route", "Ruta de"],
    ["rt_who_none", "Choose a person", "Elige una persona"],
    ["rt_pick", "Choose a person to see their route.", "Elige una persona para ver su ruta."],
    ["rt_none_who", "No stops for this person on this day.", "Esta persona no tiene paradas ese día."],
    ["rt_none_today", "You have no stops today.", "Hoy no tienes paradas."],
    ["rt_none_tomorrow", "Nothing for you tomorrow yet. It shows here once the schedule is posted with your name.",
      "Todavía no tienes nada para mañana. Aparece aquí cuando se publique el horario con tu nombre."],
    ["rt_sum_1", "1 stop", "1 parada"],
    ["rt_sum", "{n} stops", "{n} paradas"],
    ["rt_total", "{mi} miles between them, about {min} min of driving", "{mi} millas entre ellas, unos {min} min manejando"],
    ["rt_all", "Start the whole route", "Empezar toda la ruta"],
    ["rt_leg", "{mi} miles from the last stop, about {min} min", "A {mi} millas de la parada anterior, unos {min} min"],
    ["rt_leg_1", "{mi} miles from the last stop, about 1 min", "A {mi} millas de la parada anterior, 1 min"],
    ["rt_same", "Same place as the last stop", "En el mismo lugar que la parada anterior"],
    ["rt_clean", "Clean", "Limpiar"],
    ["rt_inspect", "Inspect", "Inspeccionar"],
    ["rt_inspected", "Inspected", "Inspeccionada"],
    ["rt_b2b", "Guest arrives same day", "Llega huésped el mismo día"],
    ["rt_go", "Directions", "Cómo llegar"],
    ["rt_no_address", "No address on file yet. Ask your supervisor.", "Todavía no hay dirección. Pregúntale a tu supervisor."],
    ["rt_map_alt", "Map with your stops in order", "Mapa con tus paradas en orden"],
    ["rt_foot", "Times are estimates without traffic. If the office gives you another order, follow the office.",
      "Los tiempos son estimados sin tráfico. Si la oficina te da otro orden, sigue el de la oficina."],
    ["rt_refresh", "Refresh", "Actualizar"],
    ["rt_stale", "This may be out of date. Check your signal and tap Refresh.",
      "Esto puede no estar al día. Revisa tu señal y toca Actualizar."],
    ["rt_err_closed", "This page is not open for your account.", "Esta página no está abierta para tu cuenta."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
})(window);
