/* CCC Team Portal "Team wall" strings (0.5.0), lazily loaded with wall.js and wall.css.
 * Contract: CleanerPortal_design/wall/WALL_SPEC.md.
 *
 * Part of the Wall bundle: these three files are fetched only when somebody opens the tile on home,
 * never at sign in. The two tile strings are the exception and live in web/i18n.js, because home
 * draws the tile before this file exists.
 *
 * Copy rules, the same as web/i18n.js: no em dash, no en dash, and no hyphen used as a dash.
 * Spanish never names a gender.
 *
 * THE RULES SCREEN IS THE MOST IMPORTANT COPY IN THIS FILE, and it is worth saying why. The backend
 * cannot see inside a photograph, so no code anywhere can stop somebody posting a picture taken in
 * a client's kitchen. These words and the office's take down button are the whole of that rule.
 * They are written to be read by somebody standing in a hallway holding a phone, which is why they
 * are short, concrete, and say what to do rather than what not to be.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["wall_title", "Team wall", "Muro del equipo"],
    /* Celebration, not work (Cristy, Dec 16, 2026). docs/API.md 18. */
    ["wall_intro",
      "Birthdays, wins and good moments from the whole team.",
      "Cumpleaños, logros y buenos momentos de todo el equipo."],

    /* The region filter. "All" first, then the regions, which come from the backend. */
    ["wall_all", "All", "Todas"],
    ["wall_filter_label", "Show", "Mostrar"],
    ["wall_tag_clear", "Clear", "Quitar"],
    ["wall_showing_tag", "Showing #{tag}", "Mostrando #{tag}"],

    /* Posting. */
    ["wall_post_open", "Post something", "Publicar algo"],
    ["wall_post_head", "Post to the wall", "Publicar en el muro"],
    ["wall_post_hint",
      "Share a birthday, a win or a good moment",
      "Comparta un cumpleaños, un logro o un buen momento"],
    ["wall_post_hint_group", "Write a note for the group", "Escriba una nota para el grupo"],
    ["wall_post_celebrate",
      "The wall is for celebrating: birthdays, wins, fun moments, a beautiful day on the road. Work updates go to your group or the office.",
      "El muro es para celebrar: cumpleaños, logros, momentos divertidos, un día bonito en el camino. Los temas de trabajo van en su grupo o con la oficina."],
    ["wall_post_photo", "Add a photo", "Agregar una foto"],
    ["wall_post_photo_change", "Change the photo", "Cambiar la foto"],
    ["wall_post_photo_remove", "Remove the photo", "Quitar la foto"],
    ["wall_post_send", "Post", "Publicar"],
    ["wall_post_cancel", "Cancel", "Cancelar"],
    ["wall_post_sending", "Posting", "Publicando"],
    ["wall_post_left", "{n} left", "quedan {n}"],

    /* What the wall says when there is nothing to show. */
    ["wall_none_title", "Nothing here yet", "Todavía no hay nada"],
    ["wall_none_body",
      "Be the first. A birthday shoutout, a team photo or a beautiful day on the road is a great start.",
      "Sea la primera persona. Un saludo de cumpleaños, una foto del equipo o un día bonito en el camino es un gran comienzo."],
    ["wall_none_region", "Nothing from here yet.", "Todavía no hay nada de aquí."],
    ["wall_none_tag", "No posts with that tag.", "No hay publicaciones con esa etiqueta."],
    ["wall_more", "Show older", "Ver más antiguas"],

    /* Reactions. The six, named for a screen reader. */
    ["wall_react_heart", "Love this", "Me encanta"],
    ["wall_react_clap", "Well done", "Bien hecho"],
    ["wall_react_party", "Celebrate", "Celebrar"],
    ["wall_react_laugh", "Funny", "Divertido"],
    ["wall_react_fire", "Amazing", "Increíble"],
    ["wall_react_strong", "Strong work", "Qué fuerza"],
    ["wall_react_count", "{n} reacted", "{n} reaccionaron"],

    /* The office only control. */
    ["wall_hide", "Take this down", "Quitar esto"],
    ["wall_hide_sure",
      "Take this down for everybody? It stays in the office record.",
      "¿Quitar esto para todos? Queda en el registro de la oficina."],
    ["wall_hidden", "Taken down", "Se quitó"],

    /* Errors, in the plain words of the rest of the app. */
    ["wall_err_send", "That did not send. Try again.", "No se pudo enviar. Intente otra vez."],
    ["wall_err_list", "The wall could not be loaded.", "No se pudo cargar el muro."],
    ["wall_err_long", "That is too long for one post.", "Eso es muy largo para una publicación."],
    ["wall_err_empty", "Write something, or add a photo.", "Escriba algo, o agregue una foto."],
    ["wall_err_posts",
      "That is enough posts for one day. Try again tomorrow.",
      "Son suficientes publicaciones por hoy. Intente mañana."],
    ["wall_err_photos",
      "That is enough photos for one day. Try again tomorrow.",
      "Son suficientes fotos por hoy. Intente mañana."],
    ["wall_err_photo_off",
      "Photos are off for the wall right now.",
      "Las fotos están apagadas en el muro por ahora."],

    /* ---- The rules, read once before the first post ---- */
    ["wall_rules_head", "Before you post", "Antes de publicar"],
    ["wall_rules_intro",
      "The wall is for celebrating the team. Four rules, and the first one matters most.",
      "El muro es para celebrar al equipo. Cuatro reglas, y la primera es la que más importa."],

    ["wall_rules_1_head", "Nothing from inside a home you clean", "Nada de adentro de una casa que limpia"],
    ["wall_rules_1_body",
      "No photo taken inside a client's property. Not the kitchen you just finished, not the view from the window, not the dog. The people who hire us trust us with their homes, and a photo of one on 86 phones is the kind of thing that ends a contract.",
      "Ninguna foto tomada dentro de la propiedad de un cliente. Ni la cocina que acaba de terminar, ni la vista desde la ventana, ni el perro. Las personas que nos contratan nos confían sus casas, y una foto de una de ellas en 86 teléfonos es de las cosas que terminan un contrato."],

    ["wall_rules_2_head", "People who said yes", "Personas que dijeron que sí"],
    ["wall_rules_2_body",
      "Post photos of teammates who are happy to be in them. Never a guest, never a client, never a child, and never somebody who has not agreed.",
      "Publique fotos de compañeras y compañeros que están contentos de salir en ellas. Nunca un huésped, nunca un cliente, nunca un niño, y nunca alguien que no haya dado permiso."],

    ["wall_rules_3_head", "No addresses, no codes, no names of clients", "Sin direcciones, sin códigos, sin nombres de clientes"],
    ["wall_rules_3_body",
      "The same rule as messages. No address, no door code, no lock code, no client name, no guest name.",
      "La misma regla que en los mensajes. Sin dirección, sin código de puerta, sin código de cerradura, sin nombre de cliente, sin nombre de huésped."],

    ["wall_rules_4_head", "This is not work", "Esto no es trabajo"],
    ["wall_rules_4_body",
      "The wall is for good moments: birthdays, wins, a beautiful day on the road. Work updates, turnover notes and supply requests go to your group or the office, not here. Posting is yours to do or not do. Nobody is counted, nobody is measured, and nobody has to look. It is here because six states is a lot of distance and this makes it smaller.",
      "El muro es para los buenos momentos: cumpleaños, logros, un día bonito en el camino. Los temas de trabajo, las notas de cada limpieza y los pedidos de materiales van en su grupo o con la oficina, no aquí. Publicar es cosa suya. A nadie se le cuenta, a nadie se le mide, y nadie tiene que mirar. Está aquí porque seis estados son mucha distancia y esto la hace más corta."],

    ["wall_rules_kept",
      "The office reads the wall and can take anything down. Nothing is ever really deleted.",
      "La oficina lee el muro y puede quitar cualquier cosa. Nada se borra de verdad."],
    ["wall_rules_ok", "I understand", "Entiendo"],

    /* Descriptions for a screen reader. */
    ["wall_photo_alt", "A photo posted by {name}", "Una foto publicada por {name}"],
    ["wall_photo_gone", "The photo could not be loaded.", "No se pudo cargar la foto."],
    ["wall_photo_open", "Open the photo", "Abrir la foto"],
    ["wall_photo_close", "Close the photo", "Cerrar la foto"],
    ["wall_photo_big", "The photo, full size", "La foto, en tamaño completo"],

    /* ---- Instagram style (branch teamwall-ig, docs/API.md section 18) ---- */

    /* When, under each post and each comment. */
    ["wall_time_now", "Just now", "Ahora mismo"],
    ["wall_time_min", "{n} min ago", "Hace {n} min"],
    ["wall_time_h", "{n} h ago", "Hace {n} h"],
    ["wall_time_d", "{n} d ago", "Hace {n} d"],

    /* A person's page. A filter by person, never a follow. */
    ["wall_my_page", "Your page", "Su página"],
    ["wall_person_title", "Team wall", "Muro del equipo"],
    ["wall_person_open", "Open the page of {name}", "Abrir la página de {name}"],
    ["wall_posts_one", "1 post", "1 publicación"],
    ["wall_posts_n", "{n} posts", "{n} publicaciones"],
    ["wall_person_none", "Nothing posted yet.", "Todavía no hay publicaciones."],
    ["wall_person_none_me",
      "Nothing posted yet. What you post shows here.",
      "Todavía no hay publicaciones. Lo que publique aparece aquí."],
    ["wall_grid_label", "Posts by {name}", "Publicaciones de {name}"],
    ["wall_grid_back", "Back to all the posts", "Volver a todas las publicaciones"],
    ["wall_tile_open", "{what}, {when}", "{what}, {when}"],
    ["wall_err_person", "This page could not be loaded.", "No se pudo cargar esta página."],

    /* Your picture, set from your own page. */
    ["wall_pic_rule",
      "Your picture shows next to your name for the whole team. A clear photo of your face, nothing else.",
      "Su foto aparece junto a su nombre para todo el equipo. Una foto clara de su cara, nada más."],
    ["wall_pic_add", "Add your picture", "Agregar su foto"],
    ["wall_pic_change", "Change your picture", "Cambiar su foto"],
    ["wall_pic_remove", "Remove your picture", "Quitar su foto"],
    ["wall_pic_use", "Use this picture", "Usar esta foto"],
    ["wall_pic_preview", "Your new picture", "Su foto nueva"],
    ["wall_pic_saved", "Your picture is up.", "Su foto ya está puesta."],
    ["wall_pic_bad", "That picture could not be used. Try another one.", "No se pudo usar esa foto. Intente con otra."],
    ["wall_pic_limit",
      "That is enough picture changes for one day. Try again tomorrow.",
      "Son suficientes cambios de foto por hoy. Intente mañana."],
    ["wall_pic_off", "Pictures are off for the wall right now.", "Las fotos de perfil están apagadas en el muro por ahora."],
    ["wall_pic_left", "{n} picture changes left today", "Le quedan {n} cambios de foto hoy"],
    ["wall_pic_removed",
      "The office took your picture down. You can add a new one.",
      "La oficina quitó su foto. Puede agregar una nueva."],
    ["wall_pic_remove_sure", "Remove your picture? Your initials show instead.", "¿Quitar su foto? Se mostrarán sus iniciales."],
    ["wall_pic_remove_other", "Take this picture down", "Quitar esta foto"],
    ["wall_pic_remove_other_sure",
      "Take this picture down for everybody? It stays in the office record.",
      "¿Quitar esta foto para todos? Queda en el registro de la oficina."],
    ["wall_pic_removed_done", "The picture is down.", "Se quitó la foto."],

    /* Comments. */
    ["wall_comments_title", "Comments", "Comentarios"],
    ["wall_comments_close", "Close the comments", "Cerrar los comentarios"],
    ["wall_comments_n", "{n} comments, open them", "{n} comentarios, abrirlos"],
    ["wall_comments_all", "View all {n} comments", "Ver los {n} comentarios"],
    ["wall_comments_more", "Show more comments", "Ver más comentarios"],
    ["wall_comments_none", "No comments yet. Say something kind.", "Todavía no hay comentarios. Diga algo amable."],
    ["wall_comments_off", "Comments are off right now.", "Los comentarios están apagados por ahora."],
    ["wall_comment_add", "Add a comment", "Agregar un comentario"],
    ["wall_comment_hint", "Write a comment", "Escriba un comentario"],
    ["wall_comment_send", "Send", "Enviar"],
    ["wall_comment_delete", "Delete", "Borrar"],
    ["wall_comment_delete_sure",
      "Delete your comment? It stays in the office record.",
      "¿Borrar su comentario? Queda en el registro de la oficina."],
    ["wall_err_comments", "The comments could not be loaded.", "No se pudieron cargar los comentarios."],
    ["wall_err_comments_day",
      "That is enough comments for one day. Try again tomorrow.",
      "Son suficientes comentarios por hoy. Intente mañana."],
    ["wall_err_comment_long", "That is too long for one comment.", "Eso es muy largo para un comentario."],
    ["wall_err_gone", "This post was taken down.", "Esta publicación se quitó."],

    /* Telling the office. The person reported is never told. */
    ["wall_report", "Report", "Reportar"],
    ["wall_report_post", "Report this post to the office", "Reportar esta publicación a la oficina"],
    ["wall_report_post_q", "Report this post?", "¿Reportar esta publicación?"],
    ["wall_report_comment_q", "Report this comment?", "¿Reportar este comentario?"],
    ["wall_report_body",
      "Only the office sees this, and the person is not told who sent it.",
      "Solo la oficina lo ve, y a la persona no se le dice quién lo envió."],
    ["wall_report_hint", "What is wrong with it? (you can leave this empty)", "¿Qué tiene de malo? (puede dejarlo vacío)"],
    ["wall_report_send", "Send to the office", "Enviar a la oficina"],
    ["wall_report_thanks", "Thank you. The office will look at it.", "Gracias. La oficina lo va a revisar."],
    ["wall_err_reports",
      "That is enough reports for one day. Call the office if it is urgent.",
      "Son suficientes reportes por hoy. Llame a la oficina si es urgente."],
    ["wall_done", "Done", "Listo"],

    /* Videos and GIFs. */
    ["wall_post_remind",
      "Remember: nothing from inside a client's home.",
      "Recuerde: nada de adentro de la casa de un cliente."],
    ["wall_rules_video",
      "Videos too: a camera that moves can show a client's home in one second. Film outside, or film only people.",
      "Los videos también: una cámara que se mueve puede mostrar la casa de un cliente en un segundo. Grabe afuera, o grabe solo personas."],
    ["wall_post_video", "Add a video", "Agregar un video"],
    ["wall_post_video_change", "Change the video", "Cambiar el video"],
    ["wall_post_gif", "Add a GIF", "Agregar un GIF"],
    ["wall_post_gif_change", "Change the GIF", "Cambiar el GIF"],
    ["wall_post_file_remove", "Remove it", "Quitarlo"],
    ["wall_preparing", "Getting it ready", "Preparando"],
    ["wall_video_reading", "Checking the video", "Revisando el video"],
    ["wall_video_squeezing",
      "Making the video smaller. This takes about as long as the video.",
      "Haciendo el video más pequeño. Tarda más o menos lo que dura el video."],
    ["wall_attached_photo", "The photo you are posting", "La foto que va a publicar"],
    ["wall_attached_video", "The video you are posting, {len} long", "El video que va a publicar, de {len}"],
    ["wall_attached_gif", "The GIF you are posting", "El GIF que va a publicar"],
    ["wall_video_play", "Play the video by {name}, {len}", "Ver el video de {name}, {len}"],
    ["wall_video_alt", "A video posted by {name}", "Un video publicado por {name}"],
    ["wall_gif_alt", "A GIF posted by {name}", "Un GIF publicado por {name}"],
    ["wall_err_play", "The video could not be played.", "No se pudo ver el video."],
    ["wall_err_views",
      "That is a lot of photos and videos for now. Try again later.",
      "Son muchas fotos y videos por ahora. Intente más tarde."],
    ["wall_err_video_long",
      "Videos can be 15 seconds at most. Trim it and try again.",
      "Los videos pueden durar 15 segundos como máximo. Recórtelo e intente otra vez."],
    ["wall_err_video_big",
      "That video is too big to send from this phone. Try a shorter clip.",
      "Ese video es muy grande para enviarlo desde este teléfono. Intente con uno más corto."],
    ["wall_err_video_read",
      "That video could not be read. Try another one.",
      "No se pudo leer ese video. Intente con otro."],
    ["wall_err_video_type",
      "That is not a video this app can post.",
      "Eso no es un video que esta aplicación pueda publicar."],
    ["wall_err_video_place",
      "That video carries where it was filmed. Film it again with location off.",
      "Ese video guarda dónde se grabó. Grábelo otra vez sin la ubicación."],
    ["wall_err_video_off", "Videos are off for the wall right now.", "Los videos están apagados en el muro por ahora."],
    ["wall_err_gif", "That GIF could not be used. Try another one.", "No se pudo usar ese GIF. Intente con otro."],
    ["wall_err_gif_big",
      "That GIF is too big. It can be 3 MB and 1280 pixels at most.",
      "Ese GIF es muy grande. Puede tener 3 MB y 1280 píxeles como máximo."],
    ["wall_err_gif_off", "GIFs are off for the wall right now.", "Los GIF están apagados en el muro por ahora."],
    ["wall_err_files",
      "That is enough photos and videos for one day. Try again tomorrow.",
      "Son suficientes fotos y videos por hoy. Intente mañana."],

    /* ---- Division groups (docs/API.md 18.12) ---- */
    ["wall_groups_all", "All posts", "Todas"],
    ["wall_groups_label", "Groups", "Grupos"],
    ["wall_group_posted", "Posted to {group}", "Publicado para {group}"],
    ["wall_none_group", "Nothing in this group yet.", "Todavía no hay nada en este grupo."],
    ["wall_group_note",
      "Groups are for team and division coordination. Celebrations go on All posts.",
      "Los grupos son para coordinar el equipo y la división. Las celebraciones van en Todas."],
    ["wall_audience_label", "Who sees this", "Quién lo ve"],
    ["wall_audience_all", "Everybody", "Todo el equipo"],
    ["wall_audience_everybody", "The whole team will see this post.", "Todo el equipo verá esta publicación."],
    ["wall_audience_group",
      "Only {group} and the office will see this post. Groups are for team and division coordination.",
      "Solo {group} y la oficina verán esta publicación. Los grupos son para coordinar el equipo y la división."],
    ["wall_err_group_gone",
      "That group is not available anymore. Choose another one.",
      "Ese grupo ya no está disponible. Elija otro."],
    ["wall_err_groups_off", "Groups are off for the wall right now.", "Los grupos están apagados en el muro por ahora."],

    /* The office: its two tools on the wall. */
    ["wall_office_tools", "Office tools", "Herramientas de la oficina"],
    ["wall_office_groups", "Groups", "Grupos"],
    ["wall_office_reports", "Reports", "Reportes"],
    ["wall_office_reports_n", "Reports, {n} waiting", "Reportes, {n} pendientes"],

    /* The office: groups. */
    ["wall_groups_title", "Groups", "Grupos"],
    ["wall_groups_intro",
      "A group for each division or region, for team and division coordination: schedules, turnover notes, supplies. A post to a group is seen only by its members and the office.",
      "Un grupo para cada división o región, para coordinar el equipo y la división: horarios, notas de cada limpieza, materiales. Una publicación para un grupo la ven solo sus miembros y la oficina."],
    ["wall_groups_intro_off",
      "Groups are off on the wall right now. You can set them up here, and nobody sees them until they are turned on.",
      "Los grupos están apagados en el muro por ahora. Puede prepararlos aquí, y nadie los ve hasta que se enciendan."],
    ["wall_group_new", "New group", "Grupo nuevo"],
    ["wall_group_name_head", "Name", "Nombre"],
    ["wall_group_name_en", "Name in English", "Nombre en inglés"],
    ["wall_group_name_es", "Name in Spanish (if different)", "Nombre en español (si es otro)"],
    ["wall_group_create", "Create the group", "Crear el grupo"],
    ["wall_group_made", "The group is ready. Add people below.", "El grupo está listo. Agregue personas abajo."],
    ["wall_group_empty", "No groups yet. Create the first one above.", "Todavía no hay grupos. Cree el primero arriba."],
    ["wall_group_members_one", "1 member", "1 miembro"],
    ["wall_group_members_n", "{n} members", "{n} miembros"],
    ["wall_group_closed", "Closed", "Cerrado"],
    ["wall_group_people", "People in this group", "Personas en este grupo"],
    ["wall_group_none_people", "Nobody yet. Add people below.", "Nadie todavía. Agregue personas abajo."],
    ["wall_group_add", "Add people", "Agregar personas"],
    ["wall_group_find", "Find a person by name or region", "Buscar por nombre o región"],
    ["wall_group_find_none", "Nobody by that name who is not in the group already.", "No hay nadie con ese nombre fuera del grupo."],
    ["wall_group_find_more", "{n} more. Type a name to find them.", "{n} más. Escriba un nombre para buscar."],
    ["wall_group_all_in", "Everybody is in this group already.", "Todo el equipo ya está en este grupo."],
    ["wall_group_add_btn", "Add", "Agregar"],
    ["wall_group_add_aria", "Add {name} to the group", "Agregar a {name} al grupo"],
    ["wall_group_remove_btn", "Remove", "Quitar"],
    ["wall_group_remove_aria", "Remove {name} from the group", "Quitar a {name} del grupo"],
    ["wall_group_save", "Save the name", "Guardar el nombre"],
    ["wall_group_saved", "Saved.", "Guardado."],
    ["wall_group_close", "Close this group", "Cerrar este grupo"],
    ["wall_group_reopen", "Open this group again", "Abrir este grupo otra vez"],
    ["wall_group_close_note",
      "Closing stops new posts to the group. Its members still see what was already posted.",
      "Al cerrarlo nadie puede publicar en el grupo. Sus miembros siguen viendo lo que ya se publicó."],
    ["wall_group_closed_note",
      "This group is closed. Nobody can post to it until it is opened again.",
      "Este grupo está cerrado. Nadie puede publicar en él hasta que se abra otra vez."],
    ["wall_group_close_sure",
      "Close this group? Nobody can post to it, and its members still see its old posts.",
      "¿Cerrar este grupo? Nadie podrá publicar en él, y sus miembros siguen viendo lo anterior."],
    ["wall_group_closed_done", "The group is closed.", "El grupo está cerrado."],
    ["wall_group_opened", "The group is open again.", "El grupo está abierto otra vez."],
    ["wall_err_groups", "The groups could not be loaded.", "No se pudieron cargar los grupos."],
    ["wall_err_group_name", "Give the group a name.", "Póngale un nombre al grupo."],
    ["wall_err_group_long", "That name is too long. Use 40 letters or fewer.", "Ese nombre es muy largo. Use 40 letras o menos."],
    ["wall_err_group_dup", "An open group already has that name.", "Ya hay un grupo abierto con ese nombre."],

    /* The office: reported posts and comments (docs/API.md 18.13). */
    ["wall_reports_title", "Reports", "Reportes"],
    ["wall_reports_intro",
      "Posts and comments people reported. Only the office sees this, and nobody is told who reported.",
      "Publicaciones y comentarios que se reportaron. Solo la oficina ve esto, y a nadie se le dice quién reportó."],
    ["wall_reports_none_title", "Nothing to review", "Nada que revisar"],
    ["wall_reports_none", "When somebody reports a post or a comment, it shows here.", "Cuando alguien reporte una publicación o un comentario, aparece aquí."],
    ["wall_reports_post", "Post by {name}", "Publicación de {name}"],
    ["wall_reports_comment", "Comment by {name}", "Comentario de {name}"],
    ["wall_reports_on", "On a post by {name}: {text}", "En una publicación de {name}: {text}"],
    ["wall_reports_has_photo", "With a photo", "Con una foto"],
    ["wall_reports_has_video", "With a video", "Con un video"],
    ["wall_reports_has_gif", "With a GIF", "Con un GIF"],
    ["wall_reports_once", "Reported once", "Reportado una vez"],
    ["wall_reports_n", "Reported {n} times", "Reportado {n} veces"],
    ["wall_reports_no_note", "(no note)", "(sin nota)"],
    ["wall_reports_keep", "Keep", "Dejarlo"],
    ["wall_reports_down", "Take down", "Quitarlo"],
    ["wall_reports_already", "Already taken down.", "Ya se quitó."],
    ["wall_reports_clear", "Close the report", "Cerrar el reporte"],
    ["wall_reports_kept", "Kept. The report is closed.", "Se dejó. El reporte está cerrado."],
    ["wall_reports_downed", "Taken down. The report is closed.", "Se quitó. El reporte está cerrado."],
    ["wall_err_reports_list", "The reports could not be loaded.", "No se pudieron cargar los reportes."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_WALL_I18N = ROWS; // tests/web/wall.html reads this to check both languages
})(window);
