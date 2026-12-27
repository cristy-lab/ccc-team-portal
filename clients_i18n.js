/* CCC Team Portal client view strings, lazily loaded with clients.js and clients.css.
 * Contract: docs/API.md section 23.
 *
 * Fetched only by a client account and by the office and the owner when they open the Clients tile.
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash. New
 * Spanish copy uses tú. tests/web/clients.html checks both languages.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["cl_title", "Clients", "Clientes"],
    ["cl_pick", "Choose a client to see what they see.", "Elige un cliente para ver lo que ve."],
    ["cl_none", "There are no active clients yet.", "Todavía no hay clientes activos."],
    ["cl_all", "All clients", "Todos los clientes"],
    ["cl_office_note", "This is the page this client sees. Cleaners and supervisors cannot open it.",
      "Esta es la página que ve este cliente. El equipo de limpieza y los supervisores no pueden abrirla."],
    ["cl_welcome", "Hello, {name}", "Hola, {name}"],
    ["cl_waiting_title", "Your account is almost ready", "Tu cuenta está casi lista"],
    ["cl_waiting_body", "The office still has to connect your homes. Check back soon.",
      "La oficina todavía tiene que conectar tus casas. Vuelve pronto."],
    ["cl_messages", "Messages", "Mensajes"],
    ["cl_messages_sub", "Write to your Cristal Clear team", "Escribe a tu equipo de Cristal Clear"],

    // Schedule and live status.
    ["cl_today", "Today", "Hoy"],
    ["cl_today_none", "No cleans today.", "Hoy no hay limpiezas."],
    ["cl_next", "Coming up", "Próximas limpiezas"],
    ["cl_next_none", "Nothing scheduled yet.", "Todavía no hay nada programado."],
    ["cl_recent", "Recent cleans", "Limpiezas recientes"],
    ["cl_recent_none", "No recent cleans.", "No hay limpiezas recientes."],
    ["cl_more", "Show more", "Mostrar más"],
    ["cl_homes", "My homes", "Mis casas"],
    ["cl_homes_none", "No homes yet.", "Todavía no hay casas."],
    ["cl_home_next", "Next clean: {date}", "Próxima limpieza: {date}"],
    ["cl_home_no_next", "No clean scheduled", "Sin limpieza programada"],
    ["cl_st_scheduled", "Scheduled", "Programada"],
    ["cl_st_cleaning", "Being cleaned", "En limpieza"],
    ["cl_st_cleaned", "Cleaned", "Limpia"],
    ["cl_st_inspecting", "Inspecting now", "En inspección"],
    ["cl_st_inspected", "Inspected", "Inspeccionado"],
    ["cl_by", "Inspected by {name}", "Inspeccionado por {name}"],
    ["cl_ready", "Ready to walk", "Lista para recorrer"],
    ["cl_progress", "Inspection progress", "Avance de la inspección"],
    ["cl_pct", "{n}% complete", "{n}% completado"],
    ["cl_report", "View cleaner report", "Ver reporte de limpieza"],
    ["cl_time_range", "{a} to {b}", "de {a} a {b}"],
    ["cl_time_from", "From {a}", "Desde las {a}"],

    // Invoices.
    ["cl_invoices", "Invoices", "Facturas"],
    ["cl_invoices_none", "No invoices yet.", "Todavía no hay facturas."],
    ["cl_invoice_n", "Invoice {n}", "Factura {n}"],
    ["cl_inv_open", "Open", "Pendiente"],
    ["cl_inv_paid", "Paid", "Pagada"],
    ["cl_inv_partial", "Partly paid", "Pago parcial"],
    ["cl_inv_overdue", "Past due", "Vencida"],
    ["cl_invoice_open", "View invoice", "Ver factura"],

    // The office: client chats.
    ["cl_chats", "Client chats", "Chats de cliente"],
    ["cl_chats_note", "The client, the supervisors you choose, the office and Cristy are in the chat. Cleaners never are.",
      "En el chat están el cliente, los supervisores que elijas, la oficina y Cristy. El equipo de limpieza nunca está."],
    ["cl_chats_none", "No chats with this client yet.", "Todavía no hay chats con este cliente."],
    ["cl_chat_new", "New client chat", "Nuevo chat de cliente"],
    ["cl_chat_edit", "Add or remove people", "Agregar o quitar personas"],
    ["cl_chat_open", "Open chat", "Abrir chat"],
    ["cl_chat_closed", "Closed", "Cerrado"],
    ["cl_f_name_en", "Name in English", "Nombre en inglés"],
    ["cl_f_name_es", "Name in Spanish (optional)", "Nombre en español (opcional)"],
    ["cl_f_accounts", "Client accounts", "Cuentas del cliente"],
    ["cl_f_accounts_none", "This client has no account yet. Add one on the Roster and on the ClientAccounts tab.",
      "Este cliente todavía no tiene cuenta. Agrega una en el Roster y en la pestaña ClientAccounts."],
    ["cl_f_sups", "Supervisors", "Supervisores"],
    ["cl_f_active", "This chat is open", "Este chat está abierto"],
    ["cl_save", "Save chat", "Guardar chat"],
    ["cl_saving", "Saving", "Guardando"],
    ["cl_cancel", "Cancel", "Cancelar"],
    ["cl_saved", "Chat saved.", "Chat guardado."],
    ["cl_err_name", "Write a name of up to 60 letters.", "Escribe un nombre de hasta 60 letras."],
    ["cl_err_dup", "This client already has a chat with that name.", "Este cliente ya tiene un chat con ese nombre."],
    ["cl_err_accounts", "Choose at least one client account.", "Elige al menos una cuenta del cliente."],
    ["cl_err_people", "Somebody on this list can no longer be in this chat. Check the list and save again.",
      "Alguien de esta lista ya no puede estar en este chat. Revisa la lista y guarda otra vez."],
    ["cl_err_closed", "This page is not open for your account.", "Esta página no está abierta para tu cuenta."],
    ["cl_stale", "This may be out of date. Trying again soon.", "Esto puede no estar al día. Se intentará otra vez pronto."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_CLIENTS_I18N = ROWS; // tests/web/clients.html reads this to check both languages
})(window);
