/* CCC Team Portal "Cleaning kit" strings, English and Spanish, lazy loaded before supplies.js.
 *
 * Same shape as values_i18n.js: each row is [key, English, Spanish]. The rows are added to the
 * core strings table, so t() finds them once this file has run. Spanish addresses the reader as
 * usted and names no gender. Every word the screen shows lives here, none in supplies.js.
 * The item words come from supplies_data.json, which was built from the approved 33 item catalog.
 */
(function (root) {
  "use strict";

  var ROWS = [
    ["tile_supplies_title", "Cleaning kit", "Kit de limpieza"],
    ["tile_supplies_sub", "Required materials, how to use them and where to buy them", "Materiales obligatorios, cómo usarlos y dónde comprarlos"],
    ["sk_title", "Cleaning kit", "Kit de limpieza"],
    ["sk_intro", "The materials and products Cristal Clear Cleaning asks every cleaner to have, with a picture, what each one is for, how to use it and a link to buy it on Amazon.", "Los materiales y productos que Cristal Clear Cleaning pide que tenga cada persona del equipo de limpieza, con una foto, para qué sirve cada uno, cómo usarlo y un enlace para comprarlo en Amazon."],
    ["sk_required_head", "What the tags mean", "Qué significan las etiquetas"],
    ["sk_required_note", "Required: on the Cleaning Kit Requirements list. Recommended: extra items from the how to use your cleaning kit guide.", "Obligatorio: está en la lista de requisitos del kit de limpieza. Recomendado: artículos adicionales de la guía de cómo usar su kit de limpieza."],
    ["sk_colors_head", "Microfiber cloth color code", "Código de colores de los paños de microfibra"],
    ["sk_colors_note", "Use each color only in its own area, so germs and grease never travel from one area to another.", "Use cada color solo en su propia área, para que los gérmenes y la grasa nunca pasen de un área a otra."],
    ["sk_color_orange_red", "Orange or red: Bathrooms and toilets", "Naranja o rojo: Baños e inodoros"],
    ["sk_color_yellow", "Yellow: Kitchen", "Amarillo: Cocina"],
    ["sk_color_green", "Green: General surfaces and dusting", "Verde: Superficies generales y polvo"],
    ["sk_color_blue", "Blue: Glass and mirrors", "Azul: Vidrios y espejos"],
    ["sk_never_head", "Never mix products", "Nunca mezcle productos"],
    ["sk_never_body", "One product at a time. Rinse the surface with water and dry it before using the next product. Bleach never meets Bar Keeper's Friend, vinegar, toilet bowl cleaner, ammonia or glass cleaner.", "Un producto a la vez. Enjuague la superficie con agua y séquela antes de usar el siguiente producto. La lejía nunca se junta con Bar Keeper's Friend, vinagre, limpiador de inodoros, amoníaco ni limpiador de cristales."],
    ["sk_cat_protection", "Protection", "Protección"],
    ["sk_cat_cloths", "Cloths and paper", "Paños y papel"],
    ["sk_cat_products", "Cleaning products", "Productos de limpieza"],
    ["sk_cat_tools", "Tools", "Herramientas"],
    ["sk_cat_floors", "Floors", "Pisos"],
    ["sk_cat_unit", "Laundry, trash and BBQ", "Lavandería, basura y barbacoa"],
    ["sk_tag_required", "Required", "Obligatorio"],
    ["sk_tag_recommended", "Recommended", "Recomendado"],
    ["sk_buy", "Buy on Amazon", "Comprar en Amazon"],
    ["sk_buy_label", "Buy {name} on Amazon, opens in a new tab", "Comprar {name} en Amazon, se abre en una pestaña nueva"],
    ["sk_photo_alt", "Picture of {name}", "Foto de {name}"],
    ["sk_1_name", "Gloves (disposable or reusable)", "Guantes (desechables o reutilizables)"],
    ["sk_1_use", "Protect your skin from chemicals and germs. Put on a fresh pair at every property, and change them the moment one tears or a product gets inside. CCC pays for gloves, so ask the office for more.", "Proteja su piel de los productos químicos y los gérmenes. Póngase un par nuevo en cada propiedad y cámbielos en cuanto uno se rompa o le entre producto. CCC paga los guantes, así que pida más a la oficina."],
    ["sk_2_name", "Microfiber cloths: blue, green, yellow, and orange or red", "Paños de microfibra: azul, verde, amarillo y naranja o rojo"],
    ["sk_2_use", "Wipe and polish surfaces with the cleaning product. Each color is used for a different area, so a cloth from one area is never used in another. Rinse used cloths before washing them.", "Limpie y dé brillo a las superficies con el producto de limpieza. Cada color se usa para un área diferente, así que un paño de un área nunca se usa en otra. Enjuague los paños usados antes de lavarlos."],
    ["sk_3_name", "Lycra cloths", "Paños de Lycra"],
    ["sk_3_use", "Special for glass and mirrors, to avoid streaks.", "Especial para vidrios y espejos, para evitar las marcas."],
    ["sk_4_name", "Scraper", "Raspador"],
    ["sk_4_use", "Scrapes stuck on residue, stickers and paint from glass and smooth hard surfaces. Keep the blade flat and away from your skin.", "Raspa residuos pegados, calcomanías y pintura del vidrio y de superficies duras y lisas. Mantenga la cuchilla plana y lejos de su piel."],
    ["sk_5_name", "Steel wool", "Lana de acero"],
    ["sk_5_use", "Slightly wet it and use circular motions to remove grease and rust. Also good for baked on food and grease on pots, pans and grills.", "Humedézcala un poco y use movimientos circulares para quitar la grasa y el óxido. También sirve para comida y grasa pegada en ollas, sartenes y parrillas."],
    ["sk_6_name", "Sponges", "Esponjas"],
    ["sk_6_use", "Scrub dishes, sinks, counters and tubs. Use the scrub side for tough grime and the sponge side for general washing.", "Talle platos, fregaderos, encimeras y bañeras. Use el lado abrasivo para la suciedad difícil y el lado de esponja para el lavado general."],
    ["sk_7_name", "Bleach or bleach spray", "Lejía o spray de lejía"],
    ["sk_7_use", "For disinfecting and whitening, best on bathroom porcelain and tile. CCC standard: use a product containing bleach on showers every time they are cleaned, so mildew does not come back.", "Para desinfectar y blanquear, mejor en la porcelana y los azulejos del baño. Norma de CCC: use un producto con lejía en las duchas cada vez que las limpie, para que el moho no vuelva."],
    ["sk_7_safety", "Safety: never mix bleach with Bar Keeper's Friend, vinegar, toilet bowl cleaner, ammonia or glass cleaner. Rinse the surface with water and dry it before another product touches it.", "Seguridad: nunca mezcle la lejía con Bar Keeper's Friend, vinagre, limpiador de inodoros, amoníaco ni limpiador de cristales. Enjuague la superficie con agua y séquela antes de que otro producto la toque."],
    ["sk_8_name", "Spray bottle", "Botella con atomizador"],
    ["sk_8_use", "Holds cleaning products. Keep every product in its own labeled container. Never top up a bottle with a different product, and never pour a product into a drink bottle.", "Contiene los productos de limpieza. Mantenga cada producto en su propio envase etiquetado. Nunca rellene una botella con un producto diferente, y nunca ponga un producto en una botella de bebida."],
    ["sk_9_name", "Pinalen all-purpose cleaner", "Limpiador multiusos Pinalen"],
    ["sk_9_use", "Multipurpose cleaner for floors and surfaces. It can be used to mop, diluted in water. If you are not sure what is in a multipurpose cleaner, never let it meet bleach.", "Limpiador multiusos para pisos y superficies. Se puede usar para trapear, diluido en agua. Si no sabe qué contiene un limpiador multiusos, nunca lo deje juntarse con la lejía."],
    ["sk_10_name", "Scrub Mommy Power Paste", "Pasta limpiadora Scrub Mommy Power Paste"],
    ["sk_10_use", "Non scratch cleaning paste for sinks, stovetops and stainless fixtures.", "Pasta limpiadora que no raya, para fregaderos, estufas y accesorios de acero inoxidable."],
    ["sk_11_name", "Dawn Powerwash", "Dawn Powerwash"],
    ["sk_11_use", "Spray on grease on dishes, stovetops and counters, let it sit briefly, then wipe or rinse.", "Rocíe sobre la grasa en platos, estufas y encimeras, deje actuar un momento y luego limpie o enjuague."],
    ["sk_12_name", "Bar Keeper's Friend", "Bar Keeper's Friend"],
    ["sk_12_use", "Apply on a microfiber cloth to shine faucets and drains. It lifts rust and hard water spots.", "Aplique sobre un paño de microfibra para dar brillo a grifos y desagües. Quita el óxido y las manchas de agua dura."],
    ["sk_12_safety", "Safety: Bar Keeper's Friend is an acid. Never mix it with bleach or ammonia. Rinse the surface with water and dry it before the bleach spray goes near it.", "Seguridad: Bar Keeper's Friend es un ácido. Nunca lo mezcle con lejía ni con amoníaco. Enjuague la superficie con agua y séquela antes de acercar el spray de lejía."],
    ["sk_13_name", "Glass cleaner", "Limpiador de cristales"],
    ["sk_13_use", "Streak free shine on windows, mirrors and glass. Many glass cleaners contain ammonia, so never mix glass cleaner with bleach.", "Brillo sin marcas en ventanas, espejos y vidrios. Muchos limpiadores de cristales contienen amoníaco, así que nunca mezcle el limpiador de cristales con lejía."],
    ["sk_14_name", "Stainless steel cleaner", "Limpiador de acero inoxidable"],
    ["sk_14_use", "Apply on stainless surfaces such as the microwave, dishwasher and fridge, then shine with microfiber or paper towel, wiping in the direction of the grain.", "Aplique sobre superficies de acero inoxidable como el microondas, el lavavajillas y la nevera, y luego dé brillo con microfibra o toalla de papel, frotando en la dirección de la veta."],
    ["sk_15_name", "Easy-Off", "Easy-Off"],
    ["sk_15_use", "Dissolves baked on grease inside ovens and on broiler pans. Never mix it with bleach. Never leave any product inside an oven.", "Disuelve la grasa pegada dentro de los hornos y en las bandejas del asador. Nunca lo mezcle con lejía. Nunca deje ningún producto dentro de un horno."],
    ["sk_16_name", "Oven, grill and fryer cleaner", "Limpiador para hornos, parrillas y freidoras"],
    ["sk_16_use", "Special degreaser for ovens, hoods and BBQ grills.", "Desengrasante especial para hornos, campanas y parrillas."],
    ["sk_17_name", "Squeegee", "Escurridor de goma"],
    ["sk_17_use", "Pulls water and glass cleaner off glass, mirrors and shower glass for a streak free finish.", "Retira el agua y el limpiador de cristales del vidrio, los espejos y el vidrio de la ducha para un acabado sin marcas."],
    ["sk_18_name", "Cleaning brush", "Cepillo de limpieza"],
    ["sk_18_use", "Scrubs tubs, tile, grout and other hard surfaces.", "Talla bañeras, azulejos, juntas y otras superficies duras."],
    ["sk_19_name", "Carrying caddy for equipment", "Cesta para transportar el equipo"],
    ["sk_19_use", "Keeps all your cleaning products and tools together, and carries them into each property.", "Mantiene juntos todos sus productos y herramientas de limpieza, y los lleva a cada propiedad."],
    ["sk_20_name", "Mop and bucket (O Cedar EasyWring spin mop)", "Fregona y cubo (O Cedar EasyWring)"],
    ["sk_20_use", "Mop hard floors after sweeping or vacuuming. Change the water between rooms.", "Trapee los pisos duros después de barrer o aspirar. Cambie el agua entre habitaciones."],
    ["sk_21_name", "Broom and dustpan", "Escoba y recogedor"],
    ["sk_21_use", "Sweep floors before mopping.", "Barra los pisos antes de trapear."],
    ["sk_22_name", "Vacuum cleaner with detachable hose", "Aspiradora con manguera desmontable"],
    ["sk_22_use", "Vacuum carpets and floors. Keep the filter and canister clean.", "Aspire alfombras y pisos. Mantenga limpios el filtro y el depósito."],
    ["sk_23_name", "Vacuum brush and extender attachments", "Accesorios de cepillo y extensión para la aspiradora"],
    ["sk_23_use", "Dusting brush and extension wand for stairs, edges, upholstery and high spots. They must fit your vacuum model.", "Cepillo para polvo y tubo de extensión para escaleras, bordes, tapicería y lugares altos. Deben ser compatibles con su modelo de aspiradora."],
    ["sk_24_name", "O Cedar H2prO Flat Mop System", "Sistema de trapeador plano O Cedar H2prO"],
    ["sk_24_use", "The latest, slimmer O Cedar mop. A flat microfiber mop with a slim dual tank body that keeps clean and dirty water separate, so floors are always mopped with clean water. Safe on sealed wood, tile, vinyl and laminate.", "El trapeador O Cedar más reciente y más delgado. Un trapeador plano de microfibra con un cuerpo delgado de doble tanque que mantiene separada el agua limpia y la sucia, así que los pisos siempre se trapean con agua limpia. Seguro para madera sellada, azulejo, vinilo y laminado."],
    ["sk_25_name", "Duster", "Plumero"],
    ["sk_25_use", "Reaches high surfaces such as ceiling fans and lamps. A green microfiber cloth can be used instead for surfaces within arm's reach.", "Alcanza superficies altas como ventiladores de techo y lámparas. Se puede usar un paño de microfibra verde en su lugar para superficies al alcance de la mano."],
    ["sk_26_name", "Magic Eraser", "Esponja mágica"],
    ["sk_26_use", "Removes marks from walls, baseboards, bathtubs, sinks, cabinets and doors.", "Quita marcas de paredes, rodapiés, bañeras, lavamanos, gabinetes y puertas."],
    ["sk_27_name", "Pumice stone (toilet, stoves and ovens)", "Piedra pómez (inodoro, estufas y hornos)"],
    ["sk_27_use", "Toilet: it is abrasive, removes stains and wears down gradually. Stoves and ovens: moisten the surface with soap or degreaser, scrub lightly, and wipe the residue with microfiber.", "Inodoro: es abrasiva, quita las manchas y se desgasta poco a poco. Estufas y hornos: humedezca la superficie con jabón o desengrasante, talle suavemente y retire el residuo con microfibra."],
    ["sk_28_name", "Odor eliminator", "Eliminador de olores"],
    ["sk_28_use", "Removes bad odors such as cigarette and marijuana smoke when sprayed through the air.", "Elimina los malos olores, como el del cigarrillo y la marihuana, cuando se rocía en el aire."],
    ["sk_29_name", "Laundry detergent (liquid or pods)", "Jabón líquido o cápsulas de detergente para lavadora"],
    ["sk_29_use", "In the units, always wash the bath and pool towels, sheets, pillowcases and kitchen towels. If any other linen needs washing, tell your group before doing it.", "En las unidades, siempre lave las toallas de baño y de piscina, las sábanas, las fundas de almohada y los paños de cocina. Si hay que lavar otra ropa de cama, avise a su grupo antes de hacerlo."],
    ["sk_30_name", "Plastic garbage bags", "Bolsas de basura de plástico"],
    ["sk_30_use", "All garbage goes in plastic bags. Pour liquids down the drain so the weight does not break the bag. Never pour oil or fat down the drain.", "Toda la basura va en bolsas de plástico. Vierta los líquidos por el desagüe para que el peso no rompa la bolsa. Nunca vierta aceite ni grasa por el desagüe."],
    ["sk_31_name", "Paper towels", "Toallas de papel"],
    ["sk_31_use", "For glass, windows, stainless steel appliances, drying glassware, cleaning BBQs, and other surfaces when you want to throw the cloth away.", "Para vidrios, ventanas, electrodomésticos de acero inoxidable, secar cristalería, limpiar barbacoas y otras superficies cuando quiera desechar el paño."],
    ["sk_32_name", "Liquid dish soap", "Jabón líquido"],
    ["sk_32_use", "Use it to wash dishes, countertops, stoves, the refrigerator and more.", "Úselo para lavar platos, encimeras, estufas, la nevera y más."],
    ["sk_33_name", "Aluminum foil", "Lámina de aluminio"],
    ["sk_33_use", "A multipurpose product. CCC recommends it to line the BBQ tray.", "Un producto multiusos. CCC lo recomienda para cubrir la bandeja de la barbacoa."]
  ];

  var strings = root.CCC_I18N && root.CCC_I18N.strings;
  if (!strings) return;
  ROWS.forEach(function (r) {
    strings.en[r[0]] = r[1];
    strings.es[r[0]] = r[2];
  });
  root.CCC_SUPPLIES_I18N = ROWS; // a test page can read this to check both languages
})(window);
