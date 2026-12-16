/* CCC Team Portal "Payment Statements" strings (0.5.4, payroll phase 1), lazily loaded with pay.js
 * and pay.css.
 *
 * Part of the Pay bundle: fetched only when somebody opens the Payment Statements tile, never at
 * sign in (README, "Size budgets"). The two tile strings are the exception and live in web/i18n.js,
 * because home draws the tile before this file exists.
 *
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash.
 * Spanish never names a gender.
 *
 * PHASE 1 SHOWS NO PAY. Every word here is about the lock: making a pay passcode, entering it, and
 * what happens when the phone is not trusted or the tries run out. The statements screen itself only
 * says that statements are coming. Nothing in this file is a number about anybody's pay.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["pay_title", "Payment Statements", "Estados de pago"],
    ["pay_loading", "Checking your pay lock…", "Revisando su candado de pago…"],

    ["pay_untrusted_head", "Use your own phone", "Use su propio teléfono"],
    ["pay_untrusted_body",
      "Pay screens open only on a phone you signed in to with your sign in code. Sign out, then sign in again on your own phone with your PIN and the code the office gave you.",
      "Las pantallas de pago solo se abren en un teléfono donde inició sesión con su código de inicio de sesión. Cierre la sesión y vuelva a entrar en su propio teléfono con su PIN y el código que le dio la oficina."],

    ["pay_set_head", "Make your pay passcode", "Cree su código de pago"],
    ["pay_set_body",
      "Choose 6 numbers that only you know. You will enter them every time you open your pay. Do not use your PIN, your sign in code or easy numbers like 123456.",
      "Elija 6 números que solo usted sepa. Los va a escribir cada vez que abra su pago. No use su PIN, su código de inicio de sesión ni números fáciles como 123456."],
    ["pay_new", "New pay passcode", "Nuevo código de pago"],
    ["pay_again", "Enter it again", "Escríbalo otra vez"],
    ["pay_set_btn", "Save my pay passcode", "Guardar mi código de pago"],

    ["pay_unlock_head", "Enter your pay passcode", "Escriba su código de pago"],
    ["pay_unlock_body",
      "Your pay stays locked until you enter your 6 number pay passcode. It locks again by itself after 10 minutes.",
      "Su pago queda con candado hasta que escriba su código de pago de 6 números. Se vuelve a cerrar solo después de 10 minutos."],
    ["pay_passcode", "Pay passcode", "Código de pago"],
    ["pay_unlock_btn", "Open my pay", "Abrir mi pago"],
    ["pay_forgot",
      "Forgot it? Ask Cristy to reset it. Then make a new one here on your own phone.",
      "¿Lo olvidó? Pídale a Cristy que lo borre. Después cree uno nuevo aquí en su propio teléfono."],

    ["pay_change_head", "Change your pay passcode", "Cambie su código de pago"],
    ["pay_current", "Current pay passcode", "Código de pago actual"],
    ["pay_change_btn", "Change my pay passcode", "Cambiar mi código de pago"],
    ["pay_change_link", "Change my pay passcode", "Cambiar mi código de pago"],
    ["pay_changed", "Your new pay passcode is saved.", "Su nuevo código de pago está guardado."],
    ["pay_cancel", "Cancel", "Cancelar"],

    ["pay_open_head", "Your statements are coming soon", "Sus estados de pago llegan pronto"],
    ["pay_open_body",
      "Your pay lock is ready. When statements are added, they will be here, and only you can open them with your pay passcode.",
      "Su candado de pago está listo. Cuando se agreguen los estados de pago, van a estar aquí, y solo usted los puede abrir con su código de pago."],
    ["pay_open_until", "Open until {time}. Then it locks again.", "Abierto hasta las {time}. Después se vuelve a cerrar."],
    ["pay_lock_now", "Lock now", "Cerrar ahora"],
    ["pay_relocked", "Your pay locked again. Enter your pay passcode to open it.",
      "Su pago se volvió a cerrar. Escriba su código de pago para abrirlo."],

    ["pay_err_format", "Use exactly 6 numbers.", "Use exactamente 6 números."],
    ["pay_err_mismatch", "The two passcodes are not the same. Try again.", "Los dos códigos no son iguales. Inténtelo otra vez."],
    ["pay_err_simple", "That passcode is too easy to guess. Choose 6 numbers with no pattern.",
      "Ese código es muy fácil de adivinar. Elija 6 números sin un patrón."],
    ["pay_err_pin", "Do not use your PIN inside your pay passcode.", "No use su PIN dentro de su código de pago."],
    ["pay_err_code", "Do not use your sign in code as your pay passcode.", "No use su código de inicio de sesión como código de pago."],
    ["pay_err_bad", "That pay passcode is not right. Try again.", "Ese código de pago no es correcto. Inténtelo otra vez."],
    ["pay_err_tries", "Too many wrong tries. Your pay is locked for {min} minutes.",
      "Demasiados intentos equivocados. Su pago queda cerrado por {min} minutos."],
    ["pay_err_off", "Payment Statements are not open for you yet.", "Los estados de pago todavía no están abiertos para usted."],
    ["pay_err_network", "No connection. Try again when you have signal.", "No hay conexión. Inténtelo otra vez cuando tenga señal."],
    ["pay_err_server", "Something went wrong. Try again in a moment.", "Algo salió mal. Inténtelo otra vez en un momento."],
    ["pay_retry", "Try again", "Intentar otra vez"]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_PAY_I18N = ROWS; // tests/web/pay.html reads this to check both languages
})(window);
