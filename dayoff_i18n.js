/* CCC Team Portal day off strings, lazily loaded with dayoff.js and dayoff.css.
 *
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash. New Spanish
 * copy uses tú. tests/dayoff.test.js checks both languages.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["do_sub", "Your supervisor answers every request.", "Tu supervisor responde cada solicitud."],
    ["do_span", "{a} to {b}", "{a} al {b}"],
    ["do_refresh", "Refresh", "Actualizar"],
    ["do_stale", "This may be out of date. Check your signal and tap Refresh.", "Esto puede no estar al día. Revisa tu señal y toca Actualizar."],
    ["do_err_closed", "This page is not open for your account.", "Esta página no está abierta para tu cuenta."],
    // Asking
    ["do_h_ask", "Ask for a day off", "Pedir un día libre"],
    ["do_lead", "Please ask at least {n} days ahead. Your supervisor approves it only if somebody can cover for you.",
      "Pídelo por lo menos {n} días antes. Tu supervisor lo aprueba solo si alguien puede cubrirte."],
    ["do_f_from", "First day off", "Primer día libre"],
    ["do_f_to", "Last day off (leave empty for one day)", "Último día libre (déjalo vacío si es un solo día)"],
    ["do_f_note", "Note for your supervisor (optional)", "Nota para tu supervisor (opcional)"],
    ["do_send", "Send request", "Enviar solicitud"],
    ["do_sending", "Sending", "Enviando"],
    ["do_sent", "{name} got your request. You will get a notice when they answer.", "{name} recibió tu solicitud. Te llegará un aviso cuando responda."],
    ["do_sent_office", "Sent to the office. You will get a notice when they answer.", "Enviada a la oficina. Te llegará un aviso cuando respondan."],
    // The lists
    ["do_h_mine", "My requests", "Mis solicitudes"],
    ["do_none_mine", "You have not asked for a day off here yet.", "Todavía no has pedido un día libre aquí."],
    ["do_h_wait", "Waiting for your answer", "Esperan tu respuesta"],
    ["do_wait_lead", "Approve only if you have coverage for that person. Say why either way.",
      "Aprueba solo si tienes quien cubra a esa persona. Explica por qué en los dos casos."],
    ["do_h_decided", "Answered by you", "Respondidas por ti"],
    ["do_h_all", "All requests", "Todas las solicitudes"],
    ["do_none_all", "Nobody has asked for a day off here yet.", "Nadie ha pedido un día libre aquí todavía."],
    // One card
    ["do_st_pending", "Waiting", "En espera"],
    ["do_st_approved", "Approved", "Aprobada"],
    ["do_st_denied", "Not approved", "No aprobada"],
    ["do_who", "Who", "Quién"],
    ["do_note", "Note", "Nota"],
    ["do_waits", "Waiting on", "Espera a"],
    ["do_office", "The office", "La oficina"],
    ["do_by_yes", "Approved by", "Aprobada por"],
    ["do_by_no", "Answered by", "Respondida por"],
    ["do_cover", "Coverage", "Cobertura"],
    ["do_reason", "Reason", "Motivo"],
    ["do_yes", "Yes", "Sí"],
    ["do_no", "No", "No"],
    ["do_short", "Asked with less than {n} days of notice.", "Pedida con menos de {n} días de aviso."],
    // Answering
    ["do_q_cover", "Do you have coverage for {name}?", "¿Tienes quien cubra a {name}?"],
    ["do_q_reason", "Why? Say who covers, or why not.", "¿Por qué? Di quién cubre, o por qué no."],
    ["do_approve", "Approve", "Aprobar"],
    ["do_deny", "Do not approve", "No aprobar"],
    ["do_hint_cover", "With no coverage the day off cannot be approved.", "Sin cobertura el día libre no se puede aprobar."],
    ["do_done_yes", "Approved. The office and the person were told.", "Aprobada. Se avisó a la oficina y a la persona."],
    ["do_done_no", "Not approved. The person was told.", "No aprobada. Se avisó a la persona."],
    // What can go wrong
    ["do_e_day", "Pick the day.", "Elige el día."],
    ["do_e_past", "That day already passed.", "Ese día ya pasó."],
    ["do_e_far", "That day is more than a year away.", "Ese día es en más de un año."],
    ["do_e_order", "The last day is before the first day.", "El último día es antes del primero."],
    ["do_e_long", "One request covers 31 days at most.", "Una solicitud cubre 31 días como máximo."],
    ["do_e_many", "You already have 5 requests waiting for an answer.", "Ya tienes 5 solicitudes esperando respuesta."],
    ["do_e_pick", "Say if you have coverage, yes or no.", "Di si tienes cobertura, sí o no."],
    ["do_e_cover", "With no coverage the day off cannot be approved.", "Sin cobertura el día libre no se puede aprobar."],
    ["do_e_reason", "Say why, in a few words.", "Explica por qué, en pocas palabras."],
    ["do_e_answered", "This request was already answered.", "Esta solicitud ya fue respondida."],
    ["do_e_not_yours", "Only that person's supervisor can answer this request.", "Solo el supervisor de esa persona puede responder esta solicitud."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_DAYOFF_I18N = ROWS; // tests/dayoff.test.js reads this to check both languages
})(window);
