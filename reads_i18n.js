/* CCC Team Portal Daily Reads strings, lazily loaded with reads.js and reads.css.
 * Contract: docs/API.md section 20.
 *
 * Part of the Reads bundle: these three files are fetched only when the owner opens the Daily Reads
 * tile, never at sign in, so the phones that can never open that screen never download them.
 *
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash.
 * English stays short and plain. This screen is Cristy's own, so the Spanish uses tú.
 *
 * tests/web/reads.html checks that every row has both languages and that none of them has a dash.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["rd_title", "Daily Reads", "Lecturas del día"],
    ["rd_private", "Only you can see this page.", "Solo tú puedes ver esta página."],

    // The day switcher.
    ["rd_prev", "Earlier day", "Día anterior"],
    ["rd_next", "Later day", "Día siguiente"],
    ["rd_pick", "Choose a day", "Elige un día"],
    ["rd_today", "Today", "Hoy"],

    // The cards.
    ["rd_track_rg", "Robert Greene", "Robert Greene"],
    ["rd_track_lib", "Library", "Biblioteca"],
    ["rd_track_lib_n", "Library, part {n} of 2", "Biblioteca, parte {n} de 2"],
    ["rd_track_biz", "Business", "Negocios"],
    ["rd_by", "by {author}", "de {author}"],
    ["rd_minutes", "{n} min read", "{n} min de lectura"],
    ["rd_earlier_run", "Earlier version", "Versión anterior"],
    ["rd_count_one", "1 read", "1 lectura"],
    ["rd_count_n", "{n} reads", "{n} lecturas"],

    // A day with nothing in it.
    ["rd_empty_title", "No reads for this day", "No hay lecturas para este día"],
    ["rd_empty_body", "The morning reads come in at about 7 AM. Check back later, or pick another day.",
      "Las lecturas de la mañana llegan como a las 7 AM. Vuelve más tarde, o elige otro día."],

    // The reading view.
    ["rd_back_list", "All reads", "Todas las lecturas"],
    ["rd_up_next", "Up next", "Lo siguiente"],
    ["rd_all_done", "That is every read for this day.", "Esas son todas las lecturas de este día."],

    // What can go wrong.
    ["rd_err_private", "This page is private.", "Esta página es privada."],
    ["rd_err_date", "That day could not be opened. Pick another one.", "No se pudo abrir ese día. Elige otro."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_READS_I18N = ROWS; // tests/web/reads.html reads this to check both languages
})(window);
