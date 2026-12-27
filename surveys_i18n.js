/* CCC Team Portal Survey answers strings, lazily loaded with surveys.js and surveys.css. Owner only. */
(function (root) {
  "use strict";

  var ROWS = [
    ["sv_sub", "The supervisor survey, newest first.", "La encuesta de supervisores, lo más nuevo primero."],
    ["sv_anon", "This survey is anonymous. You see the region and the supervisor, not who wrote it.",
      "Esta encuesta es anónima. Ves la región y el supervisor, no quién la escribió."],
    ["sv_count_one", "1 answer", "1 respuesta"],
    ["sv_count", "{n} answers", "{n} respuestas"],
    ["sv_filter", "Show answers about", "Mostrar respuestas sobre"],
    ["sv_all", "Everybody", "Todos"],
    ["sv_about", "About {who}", "Sobre {who}"],
    ["sv_no_who", "No supervisor chosen", "Sin supervisor"],
    ["sv_q_talks", "How well the supervisor communicates", "Qué tan bien se comunica el supervisor"],
    ["sv_q_answers", "How fast the supervisor answers", "Qué tan rápido responde el supervisor"],
    ["sv_q_conflict", "Any disagreement with the supervisor", "Alguna inconformidad con el supervisor"],
    ["sv_q_feels", "How they feel in the company", "Cómo se siente en la compañía"],
    ["sv_q_view", "Their view of the company", "Su punto de vista de la compañía"],
    ["sv_q_advice", "What they would improve", "Qué mejoraría"],
    ["sv_q_position", "Interested in a new position", "Interés en una nueva posición"],
    ["sv_q_first", "Written in the first box, which has no question", "Escrito en el primer cuadro, que no tiene pregunta"],
    ["sv_of10", "{n} out of 10", "{n} de 10"],
    ["sv_empty", "No answers yet.", "Todavía no hay respuestas."],
    ["sv_refresh", "Refresh", "Actualizar"],
    ["sv_stale", "This may be out of date. Check your signal and tap Refresh.",
      "Esto puede no estar al día. Revisa tu señal y toca Actualizar."],
    ["sv_err_closed", "This page is not open for your account.", "Esta página no está abierta para tu cuenta."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
})(window);
