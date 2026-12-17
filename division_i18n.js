/* CCC Team Portal Choose your division strings, lazily loaded with division.js and division.css.
 * Contract: docs/API.md section 21.
 *
 * Part of the Division bundle: fetched only by a cleaner who is asked to choose (dashboard
 * division.pick) and by the office and the owner when they open the Divisions tile.
 *
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash.
 * English stays short and plain. The Spanish uses usted, like the rest of the cleaner's app.
 *
 * tests/web/division.html checks that every row has both languages and that none of them has a dash.
 */
(function (root) {
  "use strict";

  var ROWS = [
    // The cleaner's picker.
    ["dv_title", "Choose your division", "Elija su división"],
    ["dv_intro", "Tell us which team you work with, so your supervisor can help you and review your work.",
      "Díganos con qué equipo trabaja, para que su supervisor pueda ayudarle y revisar su trabajo."],
    ["dv_step", "Step {n} of 2", "Paso {n} de 2"],
    ["dv_region_q", "Where do you work?", "¿Dónde trabaja?"],
    ["dv_no_region", "I don't know my region", "No sé cuál es mi región"],
    ["dv_next", "Next", "Siguiente"],
    ["dv_later", "Not now", "Ahora no"],
    ["dv_sup_q", "Who is your supervisor?", "¿Quién es su supervisor?"],
    ["dv_change_region", "Change region", "Cambiar región"],
    ["dv_not_sure", "I'm not sure", "No lo sé"],
    ["dv_not_sure_sub", "The office will set it for you.", "La oficina lo asignará por usted."],
    ["dv_no_sups", "No supervisor is listed for {region} yet. Choose I'm not sure and the office will set it.",
      "Todavía no hay supervisores en la lista para {region}. Elija No lo sé y la oficina lo asignará."],
    ["dv_once", "You choose only once. To change it later, ask the office.",
      "Solo puede elegir una vez. Para cambiarlo después, pídalo a la oficina."],
    ["dv_save", "Save my division", "Guardar mi división"],
    ["dv_saving", "Saving", "Guardando"],
    ["dv_pick_region", "Choose a region first.", "Primero elija una región."],
    ["dv_pick_sup", "Choose your supervisor, or I'm not sure.", "Elija a su supervisor, o No lo sé."],
    ["dv_done_title", "Thank you", "Gracias"],
    ["dv_done_body", "Your division is saved.", "Su división quedó guardada."],
    ["dv_region", "Region", "Región"],
    ["dv_supervisor", "Supervisor", "Supervisor"],
    ["dv_unknown", "Not sure yet", "Por definir"],
    ["dv_home", "Go to home", "Ir al inicio"],

    // The office's review.
    ["dv_review_intro", "What each cleaner chose when they signed in. Change or clear a choice here. Clearing asks the cleaner again.",
      "Lo que eligió cada persona al entrar. Aquí puede cambiar o borrar una elección. Si la borra, se le preguntará otra vez."],
    ["dv_off_note", "The picker is turned off in Settings, so nobody is asked right now.",
      "La pregunta está apagada en Settings, así que ahora no se le pregunta a nadie."],
    ["dv_waiting_h", "Still to choose ({n})", "Falta elegir ({n})"],
    ["dv_choices_h", "Choices ({n})", "Elecciones ({n})"],
    ["dv_none", "No choices yet.", "Todavía no hay elecciones."],
    ["dv_src_self", "Chosen by the cleaner", "Elegido por la persona"],
    ["dv_src_office", "Set by the office", "Asignado por la oficina"],
    ["dv_when", "{date}, by {name}", "{date}, por {name}"],
    ["dv_change", "Change", "Cambiar"],
    ["dv_clear", "Clear", "Borrar"],
    ["dv_set", "Set division", "Asignar división"],
    ["dv_clear_q", "Clear the choice of {name}? They will be asked again the next time they open the app.",
      "¿Borrar la elección de {name}? Se le preguntará otra vez la próxima vez que abra la app."],
    ["dv_yes_clear", "Yes, clear it", "Sí, borrarla"],
    ["dv_cancel", "Cancel", "Cancelar"],
    ["dv_save_short", "Save", "Guardar"],
    ["dv_no_sup_yet", "No supervisor yet", "Sin supervisor por ahora"],
    ["dv_no_region_val", "No region", "Sin región"],
    ["dv_saved", "Saved.", "Guardado."],
    ["dv_cleared", "Cleared. {name} will be asked again.", "Borrado. Se le preguntará otra vez a {name}."],

    // What can go wrong.
    ["dv_err_changed", "The list changed. Please choose again.", "La lista cambió. Elija otra vez, por favor."],
    ["dv_err_office", "Only the office can see this page.", "Solo la oficina puede ver esta página."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_DIVISION_I18N = ROWS; // tests/web/division.html reads this to check both languages
})(window);
