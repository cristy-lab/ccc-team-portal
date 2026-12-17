/* CCC Team Portal "Payment Statements" strings, lazily loaded with pay.js and pay.css.
 *
 * Part of the Pay bundle: fetched only when somebody opens the Payment Statements tile, never at
 * sign in (README, "Size budgets"). The two tile strings are the exception and live in web/i18n.js,
 * because home draws the tile before this file exists.
 *
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash.
 * Spanish never names a gender. Spanish uses tú (Cristy, December 17, 2026): every pay screen, the
 * lock included, speaks to the person the same way.
 *
 * HARD RULE (Cristy, December 17, 2026): cleaners never see what clients pay CCC. Nothing here names,
 * shows or asks for what a client is charged, an invoice or a client's rate. The only money on these
 * screens is the person's own pay.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["pay_title", "Payment Statements", "Estados de pago"],
    ["pay_loading", "Checking your pay lock…", "Revisando tu candado de pago…"],

    ["pay_untrusted_head", "Use your own phone", "Usa tu propio teléfono"],
    ["pay_untrusted_body",
      "Pay screens open only on a phone you signed in to with your sign in code. Sign out, then sign in again on your own phone with your PIN and the code the office gave you.",
      "Las pantallas de pago solo se abren en un teléfono donde iniciaste sesión con tu código de inicio de sesión. Cierra la sesión y vuelve a entrar en tu propio teléfono con tu PIN y el código que te dio la oficina."],

    ["pay_set_head", "Make your pay passcode", "Crea tu código de pago"],
    ["pay_set_body",
      "Choose 6 numbers that only you know. You will enter them every time you open your pay. Do not use your PIN, your sign in code or easy numbers like 123456.",
      "Elige 6 números que solo tú sepas. Los vas a escribir cada vez que abras tu pago. No uses tu PIN, tu código de inicio de sesión ni números fáciles como 123456."],
    ["pay_new", "New pay passcode", "Nuevo código de pago"],
    ["pay_again", "Enter it again", "Escríbelo otra vez"],
    ["pay_set_btn", "Save my pay passcode", "Guardar mi código de pago"],

    ["pay_unlock_head", "Enter your pay passcode", "Escribe tu código de pago"],
    ["pay_unlock_body",
      "Your pay stays locked until you enter your 6 number pay passcode. It locks again by itself after 10 minutes.",
      "Tu pago queda con candado hasta que escribas tu código de pago de 6 números. Se vuelve a cerrar solo después de 10 minutos."],
    ["pay_passcode", "Pay passcode", "Código de pago"],
    ["pay_unlock_btn", "Open my pay", "Abrir mi pago"],
    ["pay_forgot",
      "Forgot it? Ask Cristy to reset it. Then make a new one here on your own phone.",
      "¿Lo olvidaste? Pídele a Cristy que lo borre. Después crea uno nuevo aquí en tu propio teléfono."],

    ["pay_change_head", "Change your pay passcode", "Cambia tu código de pago"],
    ["pay_current", "Current pay passcode", "Código de pago actual"],
    ["pay_change_btn", "Change my pay passcode", "Cambiar mi código de pago"],
    ["pay_change_link", "Change my pay passcode", "Cambiar mi código de pago"],
    ["pay_changed", "Your new pay passcode is saved.", "Tu nuevo código de pago está guardado."],
    ["pay_cancel", "Cancel", "Cancelar"],

    ["pay_open_until", "Open until {time}. Then it locks again.", "Abierto hasta las {time}. Después se vuelve a cerrar."],
    ["pay_lock_now", "Lock now", "Cerrar ahora"],
    ["pay_relocked", "Your pay locked again. Enter your pay passcode to open it.",
      "Tu pago se volvió a cerrar. Escribe tu código de pago para abrirlo."],

    ["pay_err_format", "Use exactly 6 numbers.", "Usa exactamente 6 números."],
    ["pay_err_mismatch", "The two passcodes are not the same. Try again.", "Los dos códigos no son iguales. Inténtalo otra vez."],
    ["pay_err_simple", "That passcode is too easy to guess. Choose 6 numbers with no pattern.",
      "Ese código es muy fácil de adivinar. Elige 6 números sin un patrón."],
    ["pay_err_pin", "Do not use your PIN inside your pay passcode.", "No uses tu PIN dentro de tu código de pago."],
    ["pay_err_code", "Do not use your sign in code as your pay passcode.", "No uses tu código de inicio de sesión como código de pago."],
    ["pay_err_bad", "That pay passcode is not right. Try again.", "Ese código de pago no es correcto. Inténtalo otra vez."],
    ["pay_err_tries", "Too many wrong tries. Your pay is locked for {min} minutes.",
      "Demasiados intentos equivocados. Tu pago queda cerrado por {min} minutos."],
    ["pay_err_off", "Payment Statements are not open for you yet.", "Los estados de pago todavía no están abiertos para ti."],
    ["pay_err_network", "No connection. Try again when you have signal.", "No hay conexión. Inténtalo otra vez cuando tengas señal."],
    ["pay_err_server", "Something went wrong. Try again in a moment.", "Algo salió mal. Inténtalo otra vez en un momento."],
    ["pay_retry", "Try again", "Intentar otra vez"],

    // Payment Statements (docs/API.md section 19)
    ["ps_loading", "Loading your pay…", "Cargando tu pago…"],
    ["ps_tab_mine", "My pay", "Mi pago"],
    ["ps_tab_review", "Team review", "Revisión del equipo"],
    ["ps_tab_final", "Final approval", "Aprobación final"],
    ["ps_empty", "No pay lines yet. They show here as the period goes, updated every day.",
      "Todavía no hay líneas de pago. Aparecen aquí durante el período y se actualizan cada día."],
    ["ps_period_pick", "Pay period", "Período de pago"],
    ["ps_period", "{start} to {end}", "{start} al {end}"],
    ["ps_payday", "Payday {date}", "Día de pago: {date}"],
    ["ps_total", "Your pay this period", "Tu pago de este período"],
    ["ps_held_one", "1 line on hold is not in this total.", "1 línea en espera no está en este total."],
    ["ps_held_many", "{n} lines on hold are not in this total.", "{n} líneas en espera no están en este total."],
    ["ps_red_one", "1 line needs your review", "1 línea necesita tu revisión"],
    ["ps_red_many", "{n} lines need your review", "{n} líneas necesitan tu revisión"],
    ["ps_red_help", "Lines in red may be wrong. Check each one. If it is wrong, tap Something is wrong with this line.",
      "Las líneas en rojo pueden estar mal. Revisa cada una. Si está mal, toca Algo está mal en esta línea."],
    ["ps_on_hold", "On hold, not in this total", "En espera, no está en este total"],
    ["ps_amount_unknown", "Not known yet", "Todavía no se sabe"],
    ["ps_hours", "{n} hours", "{n} horas"],
    ["ps_hours_one", "1 hour", "1 hora"],
    ["ps_clock", "{in} to {out}", "{in} a {out}"],
    ["ps_clock_open", "In at {in}, clock out not recorded", "Entrada {in}, salida sin registrar"],
    ["ps_crew", "Crew: {names}", "Equipo: {names}"],
    ["ps_not_recorded", "not recorded", "sin registrar"],
    ["ps_wrong", "Something is wrong with this line", "Algo está mal en esta línea"],
    ["ps_edit", "Edit this line", "Editar esta línea"],
    ["ps_other_wrong", "Something else is wrong? Send a request to the office", "¿Algo más está mal? Envía una solicitud a la oficina"],
    ["ps_daily_note",
      "Updated every day. Supervisors fix red lines, your supervisor approves, then Cristy gives the final approval.",
      "Se actualiza cada día. Los supervisores corrigen las líneas en rojo, tu supervisor aprueba y después Cristy da la aprobación final."],
    ["ps_refresh", "Refresh", "Actualizar"],

    ["ps_svc_turnover", "Turnover", "Limpieza de salida"],
    ["ps_svc_deep_clean", "Deep clean", "Limpieza profunda"],
    ["ps_svc_mid_stay", "Mid stay", "Limpieza a mitad de estadía"],
    ["ps_svc_touch_up", "Touch up", "Retoque"],
    ["ps_svc_inspection", "Inspection", "Inspección"],
    ["ps_svc_laundry", "Laundry", "Lavandería"],
    ["ps_svc_other", "Other work", "Otro trabajo"],
    ["ps_kind_work", "Work", "Trabajo"],
    ["ps_kind_adjustment", "Adjustment", "Ajuste"],
    ["ps_kind_deduction", "Deduction", "Descuento"],
    ["ps_kind_reimbursement", "Reimbursement", "Reembolso"],

    ["ps_form_lead", "Fix the facts of this line. Your supervisor approves it, then Cristy.",
      "Corrige los datos de esta línea. Tu supervisor la aprueba y después Cristy."],
    ["ps_f_pay_note",
      "Pay amounts can never be edited, by anyone. After both approvals the pay is worked out again from the approved rates.",
      "Nadie puede editar los montos de pago. Después de las dos aprobaciones, el pago se calcula de nuevo con las tarifas aprobadas."],
    ["ps_f_date", "Date", "Fecha"],
    ["ps_f_property", "Property", "Casa"],
    ["ps_f_service", "Service", "Servicio"],
    ["ps_f_crew", "Crew (first names)", "Equipo (nombres)"],
    ["ps_f_in", "Clock in", "Entrada"],
    ["ps_f_out", "Clock out", "Salida"],
    ["ps_f_shift_note", "The longest shift allowed is 6 hours.", "El turno más largo permitido es de 6 horas."],
    ["ps_f_reason", "What is wrong, and what is right?", "¿Qué está mal y qué es lo correcto?"],
    ["ps_send", "Send correction", "Enviar corrección"],
    ["ps_sent", "Sent. Your supervisor will check it.", "Enviada. Tu supervisor la va a revisar."],

    ["ps_field_local_date", "Date", "Fecha"],
    ["ps_field_property", "Property", "Casa"],
    ["ps_field_service", "Service", "Servicio"],
    ["ps_field_crew_names", "Crew", "Equipo"],
    ["ps_field_clock_in", "Clock in", "Entrada"],
    ["ps_field_clock_out", "Clock out", "Salida"],
    ["ps_change", "was {old}, now {new}", "antes {old}, ahora {new}"],

    ["ps_rev_lead", "Red lines first. Edit a red line to fix its facts, then approve it. Cristy gives the final approval.",
      "Primero las líneas en rojo. Edita una línea en rojo para corregir sus datos y después apruébala. Cristy da la aprobación final."],
    ["ps_rev_office", "Everyone's lines, to read. Supervisors fix and approve them, and Cristy gives the final approval.",
      "Las líneas de todos, para leer. Los supervisores las corrigen y aprueban, y Cristy da la aprobación final."],
    ["ps_rev_empty", "Nothing to review in this period.", "No hay nada que revisar en este período."],
    ["ps_rev_red", "{n} red", "{n} en rojo"],
    ["ps_rev_held", "{n} on hold", "{n} en espera"],
    ["ps_rev_wait_sup", "{n} waiting for a supervisor", "{n} esperan al supervisor"],
    ["ps_rev_wait_owner", "{n} waiting for Cristy", "{n} esperan a Cristy"],
    ["ps_rev_reason", "Reason: {reason}", "Motivo: {reason}"],
    ["ps_rev_entered", "Entered by {name}, {date}", "Ingresada por {name}, {date}"],
    ["ps_rev_sup", "Approved by {name}, {date}", "Aprobada por {name}, {date}"],
    ["ps_rev_rejected", "Not approved by {name}: {reason}", "No aprobada por {name}: {reason}"],
    ["ps_approve", "Approve", "Aprobar"],
    ["ps_final_approve", "Give final approval", "Dar la aprobación final"],
    ["ps_reject", "Not approved", "No aprobar"],
    ["ps_reject_reason", "Why is it not approved?", "¿Por qué no se aprueba?"],
    ["ps_reject_send", "Send", "Enviar"],
    ["ps_approved_msg", "Approved. It goes to Cristy for the final approval.", "Aprobada. Pasa a Cristy para la aprobación final."],
    ["ps_final_msg", "Final approval given. The pay is worked out again at the next update.",
      "Aprobación final dada. El pago se calcula de nuevo en la próxima actualización."],
    ["ps_rejected_msg", "Marked not approved. The line stays red.", "Marcada como no aprobada. La línea sigue en rojo."],

    ["ps_final_lead",
      "Corrections the supervisor approved. Yours is the last step. Pay is never edited here: it is worked out again from the approved rates.",
      "Correcciones que el supervisor aprobó. Tu aprobación es el último paso. Aquí nunca se edita el pago: se calcula de nuevo con las tarifas aprobadas."],
    ["ps_final_empty", "Nothing is waiting for your final approval.", "Nada espera tu aprobación final."],
    ["ps_audit_title", "Audit log", "Registro de cambios"],
    ["ps_audit_empty", "No corrections in this period yet.", "Todavía no hay correcciones en este período."],
    ["ps_audit_entered", "Correction entered", "Corrección ingresada"],
    ["ps_audit_supervisor_approved", "Supervisor approved", "Aprobada por el supervisor"],
    ["ps_audit_owner_approved", "Final approval", "Aprobación final"],
    ["ps_audit_rejected", "Not approved", "No aprobada"],
    ["ps_audit_change", "{field}: was {old}, now {new}", "{field}: antes {old}, ahora {new}"],
    ["ps_role_cleaner", "own line", "su propia línea"],
    ["ps_role_office", "office", "oficina"],
    ["ps_role_supervisor", "supervisor", "supervisor"],
    ["ps_role_owner", "owner", "propietaria"],

    ["ps_err_PAY_NOT_EDITABLE", "Pay amounts can never be edited.", "Los montos de pago nunca se pueden editar."],
    ["ps_err_FIELD_NOT_ALLOWED", "That cannot be corrected here.", "Eso no se puede corregir aquí."],
    ["ps_err_NO_CHANGE", "Nothing changed. Enter the correct value.", "No cambió nada. Escribe el valor correcto."],
    ["ps_err_DATE_PERIOD", "The date must be inside this pay period.", "La fecha debe estar dentro de este período de pago."],
    ["ps_err_SERVICE_LIST", "Choose a service from the list.", "Elige un servicio de la lista."],
    ["ps_err_TIME_FORMAT", "Enter the time as hours and minutes.", "Escribe la hora con horas y minutos."],
    ["ps_err_CLOCK_IN_DATE", "The clock in must be on the date of the line.", "La entrada debe ser en la fecha de la línea."],
    ["ps_err_CLOCK_ORDER", "The clock out must be after the clock in.", "La salida debe ser después de la entrada."],
    ["ps_err_SHIFT_LONG", "A shift can be at most 6 hours.", "Un turno puede durar como máximo 6 horas."],
    ["ps_err_TEXT", "Fill this in, in 80 characters or less.", "Llena esto en 80 caracteres o menos."],
    ["ps_err_REASON", "Write the reason in 5 to 500 characters.", "Escribe el motivo en 5 a 500 caracteres."],
    ["ps_err_NOT_YOURS", "You cannot change this line.", "No puedes cambiar esta línea."],
    ["ps_err_NOT_RED", "Only a line marked in red can be corrected.", "Solo se puede corregir una línea marcada en rojo."],
    ["ps_err_OPEN_CORRECTION", "This line already has a correction waiting for approval.", "Esta línea ya tiene una corrección esperando aprobación."],
    ["ps_err_WRONG_ORDER", "The supervisor approves first, then Cristy.", "Primero aprueba el supervisor y después Cristy."],
    ["ps_err_CLOSED", "This correction is already closed.", "Esta corrección ya está cerrada."],
    ["ps_err_NOT_FOUND", "That line is not here anymore. Tap Refresh.", "Esa línea ya no está aquí. Toca Actualizar."],
    ["ps_err_NOT_OWNER", "Only Cristy gives the final approval.", "Solo Cristy da la aprobación final."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_PAY_I18N = ROWS; // tests/web/pay.html reads this to check both languages
})(window);
