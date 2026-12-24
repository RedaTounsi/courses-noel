/* Contenu de l'app : magasins, produits, menu, préparation.
   Le menu et les recettes sont écrits pour 8 convives (7 à 8 attendus).
   Aucun stock ici : rien n'a été vérifié en magasin. Les seuls prix sont ceux des
   prospectus Intermarché du 15 au 24 et du 22 au 31 décembre 2026 (champ promo)
   et ceux relevés sur intermarche.com les 22 et 23 décembre 2026, magasin Express Paris (champs web et order).
   Le champ order décrit la commande en ligne Intermarché validée le 23 décembre (39 produits, 323,15 €). */
'use strict';

const BASE_GUESTS = 8;
/* À augmenter quand la commande en ligne change : l'app recoche alors les produits commandés. */
const ORDER_REV = 7;

const SHOPS = {
  i: { name: 'Intermarché', full: 'Intermarché Express', note: 'Commande livrée le 23 décembre (283,98 € payés). 8 produits manquaient à la livraison : ils sont décochés ici, à acheter en magasin.' },
  n: { name: 'Bio et primeur', full: 'Naturalia, magasin bio ou primeur', note: 'Ce qui manque chez Intermarché. Chaque variété de champignon qui manque se remplace par le même poids de champignons bruns.' },
  g: { name: 'G20', full: 'G20', note: 'En dépannage.' },
  p: { name: 'Picard', full: 'Picard', note: 'En dépannage, avec un sac isotherme.' },
  j: { name: 'Jour J', full: 'Jour du repas, le 25 décembre', note: 'À acheter le jour du repas, le 25.' }
};
/* Magasins vers lesquels on peut reporter un produit introuvable. */
const MOVE_TO = ['i', 'n', 'g', 'p'];

/* q : [min, max, unité, suffixe] pour 8 convives (recalculé), ou { t: 'texte fixe' }.
   Unités : 'g', 'kg', 'cl', ou un nom au pluriel (ou '') pour ce qui se compte. */
const ITEMS = [
  // ——— Apéro ———
  { id: 'saumon',
    promo: 'Labeyrie MSC sauvage, 6 tranches (185 g) : 7,39 € au lieu de 11,20 €, jusqu’au 24 déc.',
    shop: 'i', aisle: 'Apéro', name: 'Saumon fumé', q: [10, 10, 'tranches'],
    brands: 'Labeyrie « Le Norvège » (valeur sûre)',
    info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. Chaque tranche coupée en 3 : une trentaine de blinis.' },
  { id: 'blinis', order: '2 × Blini apéro x25 (2,28 €)',
    promo: '-68 % sur le 2e produit L’Atelier Blini (le moins cher des deux), jusqu’au 31 déc.',
    shop: 'i', aisle: 'Apéro', name: 'Blinis', q: [50, 50, 'petits'], brands: 'Blini',
    info: 'Une trentaine au saumon, le reste pour la version végé.' },
  { id: 'cremeep', order: '1 × crème fraîche d’Isigny épaisse AOP 392 g (3,32 €)',
    shop: 'i', aisle: 'Apéro', name: 'Crème fraîche épaisse', q: { t: '1 pot' }, veg: true,
    info: 'Une petite cuillère sur chaque blini. Épaisse, pour qu’elle tienne.' },
  { id: 'aneth', order: '1 × aneth lyophilisé Bouton d’Or 5 g (3,04 €)',
    web: 'Pas d’aneth frais en ligne : aneth lyophilisé à la place.',
    shop: 'i', aisle: 'Apéro', name: 'Aneth', q: { t: '1 pot' }, veg: true },
  { id: 'crev', order: '4 × crevettes décortiquées cuites bio Intermarché 100 g (3,99 €)',
    shop: 'i', aisle: 'Apéro', name: 'Crevettes décortiquées cuites', q: [400, 400, 'g'],
    info: 'Déjà décortiquées : rien à préparer.' },
  { id: 'citron', order: '1 filet de 4 citrons bio (1,99 €)',
    shop: 'i', aisle: 'Apéro', name: 'Citrons', q: { t: '4' }, veg: true, info: 'Pour le saumon et les crevettes.' },
  { id: 'foie', order: '2 × Delpeyrat entier mi-cuit IGP 180 g (26,90 € pièce)',
    web: 'Delpeyrat entier mi-cuit IGP, 180 g : 26,90 €, sans nitrite dans les ingrédients.',
    shop: 'i', aisle: 'Apéro', name: 'Foie gras de canard entier mi-cuit', q: { t: '2 pochons de 180 g' },
    info: 'En toasts : compte 10 à 15 g par toast, soit 25 à 30 toasts avec les 2 pochons. Un seul pochon suffit si vous voulez alléger.',
    trap: '« Bloc » = reconstitué. E250 (nitrite) à éviter.' },
  { id: 'toasts', order: '1 × Jacquet Les Toasts pour foie gras, briochés et nature, 500 g (2,96 €)',
    shop: 'i', aisle: 'Apéro', name: 'Toasts pour foie gras', q: { t: '1 sachet de 500 g' }, veg: true,
    info: 'Petits toasts tout prêts, moitié briochés, moitié nature. Aussi pour les toasts au faux foie gras.' },
  { id: 'figue', shop: 'i', aisle: 'Apéro', name: 'Chutney de figue', q: { t: '1 pot' }, veg: true, info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. Sous le foie gras et sous le faux foie gras.' },
  { id: 'mache', order: '2 × mâche Florette 125 g (2,05 €)',
    shop: 'i', aisle: 'Apéro', name: 'Mâche', q: { t: '2 sachets' }, veg: true, info: 'Pour les toasts, les feuilletés au chèvre et le fromage.' },
  { id: 'faux', shop: 'n', aisle: 'À trouver ici', name: 'Faux foie gras', q: { t: '1 pot' }, veg: true,
    info: 'Pour les toasts végé : celui que vous aimez bien, chez Naturalia.' },
  { id: 'shii', shop: 'n', aisle: 'Champignons du bourguignon', name: 'Shiitakés frais', q: { t: '400 g' }, veg: true,
    info: 'Achetés le 24 : 400 g. Les plus parfumés, presque fumés. Les 2 boîtes de shiitakés séchés restent en réserve.' },
  { id: 'pleu', shop: 'n', aisle: 'Champignons du bourguignon', name: 'Pleurotes', q: { t: '320 g' }, veg: true,
    info: 'Achetées le 24 : 320 g. Texture tendre. À déchirer à la main plutôt qu’à couper.' },
  { id: 'giro', shop: 'n', aisle: 'Champignons du bourguignon', name: 'Girolles', q: { t: '150 à 200 g' }, veg: true, opt: true,
    info: 'L’option « élégante » de la recette. Hors saison en décembre : fraîches, elles seront rares et chères. À poêler à part et à ajouter à la toute fin.' },
  { id: 'fauxsaumon', web: 'Aucun saumon végétal chez Intermarché en ligne.',
    shop: 'n', aisle: 'À trouver ici', name: 'Faux saumon fumé (végétal)', q: { t: '1 paquet' }, veg: true,
    info: 'Pour les blinis végé. Sinon : blinis crème et aneth avec un zeste de citron.' },

  // ——— Entrée ———
  { id: 'chevre', order: '1 × crottin de Chavignol AOP, les 2 (5,00 €) et 1 × crottin de chèvre Rians, les 2 (3,19 €)',
    web: 'Le site limite chaque référence à 1 paquet : deux marques pour avoir 4 crottins.',
    shop: 'i', aisle: 'Entrée', name: 'Crottins de chèvre', q: { t: '4 crottins de 60 g' }, veg: true,
    info: '8 feuilletés = 8 demi-crottins = 4 crottins, et 1 pâte coupée en 8.' },
  { id: 'pate', order: '3 × Marie pur beurre 230 g (1,29 €)',
    shop: 'i', aisle: 'Entrée', name: 'Pâtes feuilletées pur beurre', q: { t: '3 pâtes de 230 g' }, veg: true,
    info: '1 pour les 8 feuilletés au chèvre, 1 pour le Wellington, 1 de secours (décor ou rallonge).' },
  { id: 'oeufs', shop: 'i', aisle: 'Entrée', name: 'Œufs', q: { t: '6' }, veg: true,
    info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. 2 pour lier la farce du Wellington, 1 pour dorer les feuilletés au chèvre.' },

  // ——— Les deux plats ———
  { id: 'champ', order: '4 × champignons bruns de Paris 400 g (2,49 €)',
    web: 'Ni shiitakés, ni portobellos, ni pleurotes, ni girolles fraîches en ligne : uniquement des champignons bruns de Paris.',
    shop: 'i', aisle: 'Plats : légumes', name: 'Champignons bruns de Paris', q: { t: '1,6 kg (4 barquettes)' }, veg: true,
    info: '1 280 g pour le bourguignon (ils remplacent les portobellos et complètent les pleurotes), 220 g pour le Wellington. Il en reste environ 100 g.' },
  { id: 'carottes', order: '1 × carottes bio, filet de 1 kg (2,29 €)',
    shop: 'i', aisle: 'Plats : légumes', name: 'Carottes', q: { t: '8 (1 kg)' }, veg: true, info: '6 pour le bourguignon, 2 pour le Wellington.' },
  { id: 'echal', order: '1 filet de 500 g (1,19 €) + 100 g en vrac (0,32 €)',
    shop: 'i', aisle: 'Plats : légumes', name: 'Échalotes', q: { t: '21 (environ 600 g)' }, veg: true,
    info: '20 pour le bourguignon, 1 pour les épinards du Wellington.' },
  { id: 'ail', order: '150 g en vrac, soit 1 à 2 têtes (2,24 €)',
    shop: 'i', aisle: 'Plats : légumes', name: 'Ail', q: { t: '10 gousses' }, veg: true, info: '6 pour le bourguignon, 4 pour le Wellington.' },
  { id: 'oignon', order: '1 oignon jaune en vrac (0,41 €)',
    shop: 'i', aisle: 'Plats : légumes', name: 'Oignon jaune', q: { t: '1 petit' }, veg: true, info: 'Wellington.' },
  { id: 'celeri', order: '2 tiges de céleri branche en vrac (0,66 €)',
    shop: 'i', aisle: 'Plats : légumes', name: 'Céleri branche', q: { t: '2 tiges' }, veg: true, info: 'Wellington.' },
  { id: 'epin', order: '1 × épinards feuilles Bonduelle surgelés 750 g (2,45 €)',
    web: 'Pas de jeunes pousses fraîches en quantité en ligne : épinards en feuilles surgelés.',
    shop: 'i', aisle: 'Plats : légumes', name: 'Épinards', q: { t: '1 sachet surgelé' }, veg: true,
    info: 'Wellington : la recette demande 350 g de pousses fraîches, soit environ 300 g de surgelés, décongelés et très bien essorés.' },
  { id: 'beurre', order: '2 × beurre d’Isigny AOP doux 250 g (3,30 €)',
    shop: 'i', aisle: 'Plats : épicerie', name: 'Beurre doux', q: { t: '2 plaquettes de 250 g' }, veg: true,
    info: '160 g pour le bourguignon, environ 45 g pour le Wellington. Le reste pour la table.' },
  { id: 'vincuis', order: '1 × Bourgogne AOP Pinot noir Expert Club 75 cl (9,00 €)',
    shop: 'i', aisle: 'Plats : épicerie', name: 'Vin rouge pour la cuisson', q: { t: '1 bouteille (70 cl)' }, veg: true,
    info: 'Pour le bourguignon : la recette demande un pinot noir.' },
  { id: 'bouil', order: '1 × bouillon cubes bio légumes Maggi, 8 cubes (1,95 €)',
    shop: 'i', aisle: 'Plats : épicerie', name: 'Bouillon de légumes', q: { t: '1 boîte de cubes' }, veg: true,
    info: '70 cl de bouillon pour le bourguignon, 1 cube émietté dans le Wellington.' },
  { id: 'herbes', order: 'Romarin de Provence en branche (1,82 €)',
    shop: 'i', aisle: 'Plats : épicerie', name: 'Romarin', q: { t: '1 sachet' }, veg: true,
    info: 'Le thym, vous l’avez déjà. Pas de sauge : le Wellington se fait sans.' },
  { id: 'laurier', shop: 'i', aisle: 'Plats : épicerie', name: 'Laurier (ou bouquets garnis)', q: { t: '1 sachet' }, veg: true,
    info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. Pour le bourguignon. Des feuilles de laurier seules suffisent, puisque vous avez le thym.' },
  { id: 'pois', order: 'Remplacés à la livraison par 1 × pois chiches Top Budget, boîte de 265 g égoutté (0,61 €)',
    shop: 'i', aisle: 'Plats : épicerie', name: 'Pois chiches', q: { t: '1 boîte de 400 g' }, veg: true, info: 'Wellington.' },
  { id: 'chapelure',
    shop: 'i', aisle: 'Plats : épicerie', name: 'Chapelure', q: { t: '1 boîte' }, veg: true, info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. Wellington : environ 30 g, plus si la farce est trop humide.' },
  { id: 'placard', shop: 'i', aisle: 'À vérifier dans les placards', name: 'Farine, huile d’olive, sel, poivre, film alimentaire', q: { t: 'Un peu de chaque' }, veg: true,
    info: 'Pas dans le panier. Farine : 4 c. à s. pour le bourguignon. Film alimentaire : pour rouler la farce du Wellington. Déjà à la maison d’après vous : sauce soja, concentré de tomate, muscade, thym, mayonnaise, papier cuisson, serviettes, sacs poubelle.' },

  // ——— Fromages et dessert ———
  { id: 'from', order: '1 × comté 24 mois AOP 200 g environ, 1 × roquefort Société Caves Baragnaudes 150 g (4,79 €)',
    promo: '« Foire au comté » AOP, de 9 à 30 mois, à partir de 16,99 € le kg, jusqu’au 24 déc.',
    shop: 'i', aisle: 'Fromages et dessert', name: 'Comté et roquefort', q: { t: 'Environ 350 g' } },
  { id: 'brie', shop: 'i', aisle: 'Fromages et dessert', name: 'Brie de Meaux', q: { t: '1 part de 200 g' },
    info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. Le troisième fromage du plateau, de préférence AOP au lait cru.' },
  { id: 'fromv', shop: 'i', aisle: 'Fromages et dessert', name: 'Fromage sans présure animale', q: { t: '1 petit' }, veg: true, opt: true,
    look: 'Sur l’étiquette : « présure végétale », « coagulant microbien » ou « convient aux végétariens ».',
    info: 'Seulement si la personne végé évite la présure animale.' },
  { id: 'ferrero', order: '1 × boîte de 30 Ferrero Rocher 375 g (10,24 €)',
    shop: 'i', aisle: 'Fromages et dessert', name: 'Ferrero Rocher', q: { t: '1 boîte de 30' },
    trap: 'Contient des noisettes : à écarter pour toute personne allergique aux fruits à coque.' },
  { id: 'clem', order: '1 × filet de 1 kg, Espagne (1,89 €)',
    shop: 'i', aisle: 'Fromages et dessert', name: 'Clémentines', q: { t: '1 kg' }, veg: true, opt: true,
    info: 'Pas dans votre menu : gardées pour accompagner les Ferrero. À retirer du panier si vous n’en voulez pas.' },

  // ——— Boissons ———
  { id: 'bulles', order: '2 × champagne Nicolas Feuillatte Grande Réserve brut (33,60 €)',
    promo: 'Nicolas Feuillatte brut : 20,11 € au lieu de 22,35 € en magasin, jusqu’au 24 déc. Avec la carte : 10 € en bon d’achat tous les 30 € d’alcools, du 21 au 24 déc. (conditions en caisse).',
    shop: 'i', aisle: 'Boissons', name: 'Champagne', q: { t: '2 bouteilles' } },
  { id: 'vin', order: '3 × Bourgogne Hautes-Côtes-de-Beaune rouge Pierre de Chaume (14,12 €), 1 × Bourgogne Chardonnay blanc Expert Club (7,17 €)',
    shop: 'i', aisle: 'Boissons', name: 'Vin de Bourgogne', q: { t: '3 rouges, 1 blanc' } },
  { id: 'eau', order: '1 × San Pellegrino 1 l (0,65 €)',
    shop: 'i', aisle: 'Boissons', name: 'Eau pétillante', q: { t: '1 l' }, info: 'Eau plate : celle du robinet, en carafe.' },
  { id: 'jus', shop: 'i', aisle: 'Boissons', name: 'Jus de pomme', q: { t: '2 l' }, veg: true,
    info: 'Manquant à la livraison du 23 déc. : à acheter en magasin. Pur jus, pour ceux qui ne boivent pas d’alcool.' },


  // ——— Jour du repas ———
  { id: 'pain', shop: 'j', aisle: 'Boulangerie', name: 'Baguettes', q: [2, 3, ''], veg: true,
    info: 'Pour les rillettes et les fromages. À réserver la veille si possible.' }
];

/* Le déroulé du repas : quoi servir, avec quoi, et comment le présenter.
   serve : gestes de préparation et de présentation, dans l'ordre.
   recipes : recettes complètes (ingrédients et étapes), repliées par défaut. */
const MENU = [
  { title: 'Apéro', time: 'Environ 45 min, debout ou au salon',
    text: 'Blinis au saumon, crème et aneth. Crevettes mayonnaise. Toasts de foie gras sur chutney de figue et mâche.',
    drink: 'Champagne Nicolas Feuillatte bien frais (2 bouteilles, environ 12 flûtes). Jus de pomme et eau pétillante pour ceux qui ne boivent pas d’alcool.',
    serve: [
      'Foie gras : sors-le du frigo 15 min avant. Tranche-le avec un couteau passé sous l’eau chaude et essuyé entre chaque tranche, puis recoupe à la taille des toasts. Garnis-les au dernier moment pour qu’ils restent croustillants.',
      'Toasts : les petits toasts Jacquet tout prêts, passés 1 à 2 min au grille-pain ou au four pour les tiédir. Sur chacun : une pointe de chutney de figue, 2 ou 3 feuilles de mâche, le foie gras par-dessus, un tour de poivre.',
      'Blinis : 2 à 3 min au four ou au grille-pain, juste tièdes. Laisse-les refroidir une minute avant de garnir, sinon la crème coule.',
      'Sur chaque blini : un tiers de tranche de saumon, une petite cuillère de crème épaisse, une pincée d’aneth, quelques gouttes de citron.',
      'Crevettes : dans un bol, la mayonnaise et des quartiers de citron à côté, avec des piques.'
    ],
    veg: 'Blinis au faux saumon avec crème et aneth, et toasts de faux foie gras sur chutney et mâche. Dresse-les sur une assiette à part, pour ne pas les mélanger avec le saumon et le foie gras.' },
  { title: 'Entrée', time: 'À table. Les feuilletés cuisent pendant l’apéro',
    text: 'Feuilletés au chèvre chaud, rillettes de maman.',
    drink: 'Bourgogne blanc bien frais : il va très bien avec le chèvre chaud.',
    serve: [
      'Compte 1 feuilleté par personne : 8 feuilletés = 1 pâte feuilletée et 4 crottins.',
      'Coupe la pâte ronde en 8 parts, comme une pizza. Coupe chaque crottin en deux dans l’épaisseur.',
      'Pose un demi-crottin sur chaque part, replie la pâte autour et pince les bords. Dore au jaune d’œuf.',
      'Four à 200 °C, environ 20 min, jusqu’à ce qu’ils soient bien dorés. Surveille à partir de 15 min.',
      'Sers chaud sur un peu de mâche. Rillettes au centre de la table, avec du pain.'
    ],
    veg: 'Le feuilleté au chèvre. Les rillettes ne sont pas pour elle si elles sont à la viande ou au poisson.' },
  { title: 'Plat', badge: '100 % végé pour tous', time: 'Bourguignon fait la veille, Wellington au four pendant l’entrée',
    text: 'Wellington végétarien, bourguignon de champignons, purée mousseline.',
    drink: 'Bourgogne rouge Hautes-Côtes-de-Beaune, ouvert 30 min avant et servi un peu frais (16 à 17 °C).',
    serve: [
      'Wellington : laisse-le reposer 5 à 10 min à la sortie du four, puis tranche au couteau à pain, en 8 tranches.',
      'Bourguignon : réchauffé à feu doux, servi dans sa cocotte au milieu de la table.',
      'Dans chaque assiette : une tranche de Wellington, une cuillère de purée, le bourguignon à côté ou sur la purée, jamais sur la pâte (elle ramollit).'
    ],
    recipes: [
      { name: 'Wellington végétarien', note: 'Quantités de la recette, inchangées : 1 Wellington, 8 tranches. Trois adaptations : sans les 90 g de noix (allergie), sans rien à la place ; 2 œufs à la place des « œufs de lin », beurre classique à la place du beurre végétal.',
        ing: [
          'Légumes : 2 c. à s. d’huile d’olive, 1 petit oignon, 2 carottes, 2 tiges de céleri, le tout en petits dés ; 3 grosses gousses d’ail hachées',
          '1 c. à c. de thym et 1 de romarin (plus 1 de sauge si tu en as), sel, poivre',
          '220 g de champignons mixés',
          '2 c. à s. de concentré de tomate, 1 c. à s. de sauce soja, 1 cube de bouillon de légumes',
          'Liant : 400 g de pois chiches (1 boîte) égouttés et écrasés, environ 30 g de chapelure, 2 œufs battus',
          'Épinards : 1 c. à s. de beurre, 1 c. à s. d’huile d’olive, 1 échalote, 1 gousse d’ail, 350 g de pousses fraîches (ou 300 g de surgelés), 1 pincée de muscade',
          '1 pâte feuilletée, 1 à 2 c. à s. de beurre fondu'
        ],
        steps: [
          'Champignons : ne les épluche pas et ne les lave pas à grande eau. Essuie-les avec un papier absorbant humide et recoupe juste le bout sec du pied. S’ils sont très terreux, passe-les très vite sous l’eau froide et sèche-les aussitôt : gorgés d’eau, ils bouillent au lieu de dorer.',
          'Fais suer l’oignon, le céleri, les carottes et l’ail dans l’huile, 8 min à feu moyen.',
          'Ajoute les champignons mixés. Fais revenir 10 min, jusqu’à ce que l’eau soit évaporée et la poêle sèche : c’est ce qui garde la pâte croustillante.',
          'Ajoute les herbes, 1 à 2 min. Puis la sauce soja, le concentré de tomate et le cube émietté, encore 1 min. Laisse refroidir.',
          'Mélange avec les pois chiches écrasés, la chapelure, les œufs, sel et poivre. Sans les noix, la farce est un peu plus humide : rajoute de la chapelure jusqu’à ce qu’elle se tienne.',
          'Avec du film alimentaire, forme un boudin bien serré. Au frigo jusqu’au montage (la veille, c’est parfait).',
          'Épinards : fais revenir l’échalote et l’ail dans le beurre et l’huile, ajoute les épinards et la muscade. Quand ils sont tombés, presse-les pour sortir toute l’eau.',
          'Déroule la pâte, étale les épinards, pose le boudin sans son film. Roule serré, coupe ce qui dépasse et soude les bouts.',
          'Badigeonne de beurre fondu et décore avec les chutes de pâte.',
          'Four à 200 °C, 35 min, jusqu’à ce qu’il soit doré. Repos 5 à 10 min avant de trancher.'
        ] },
      { name: 'Bourguignon de champignons', note: 'Recette pour 4 doublée pour 8. Il te faut une cocotte d’au moins 6 litres, ou deux cocottes.',
        ing: [
          '2 kg de champignons, selon tes achats du 24 : 1 280 g de champignons bruns de Paris (un peu plus de 3 barquettes) en lamelles ou en quartiers, 400 g de shiitakés frais en lamelles, 320 g de pleurotes déchirées à la main',
          'En option, pour plus de goût : 1 boîte de shiitakés séchés (25 g), trempés 20 à 30 min dans de l’eau tiède. L’eau de trempage, filtrée, remplace une partie du bouillon',
          'En option : les girolles en bocal, rincées, séchées, poêlées 2 à 3 min au beurre et ajoutées dans les 10 dernières minutes, ou au moment de réchauffer',
          '6 carottes en rondelles',
          '20 échalotes coupées en deux ou en quatre',
          '6 gousses d’ail hachées',
          '160 g de beurre',
          '70 cl de vin rouge (la bouteille de pinot noir)',
          '70 cl de bouillon de légumes',
          '2 c. à s. de concentré de tomate',
          '4 c. à s. de farine (30 à 40 g)',
          '2 c. à s. de sauce soja',
          '6 brins de romarin, 12 brins de thym (ou 2 c. à c. de thym séché), 6 feuilles de laurier',
          'Sel, poivre'
        ],
        steps: [
          'Champignons : ne les épluche pas et ne les lave pas à grande eau. Essuie-les avec un papier absorbant humide et recoupe juste le bout sec du pied. S’ils sont très terreux, passe-les très vite sous l’eau froide et sèche-les aussitôt : gorgés d’eau, ils bouillent au lieu de dorer. Pour les shiitakés frais, retire les pieds, trop fermes.',
          'Fais dorer les champignons dans une partie du beurre, à feu assez vif, variété par variété, en 4 ou 5 fois : s’ils sont trop serrés, ils rendent leur eau au lieu de dorer. C’est l’étape longue, compte 30 min.',
          'Réserve-les dans un saladier, sale et poivre.',
          'Dans la même cocotte, fais revenir les carottes et les échalotes dans le reste du beurre. Ajoute l’ail au bout de 5 min.',
          'Ajoute la farine et le concentré de tomate, mélange bien. Verse le vin et laisse frémir 2 min.',
          'Verse le bouillon et la sauce soja. Ajoute thym, romarin, laurier, sel et poivre, puis remets les champignons.',
          'Laisse mijoter 30 min à feu doux, jusqu’à ce que la sauce épaississe. Avec le double de quantité, ça peut demander 10 à 15 min de plus.',
          'Retire le laurier et les branches de thym et de romarin avant de servir.'
        ] }
    ] },
  { title: 'Fromages', time: 'À sortir du frigo 1 h avant',
    text: 'Comté 24 mois, brie de Meaux, roquefort, avec le reste de mâche.',
    drink: 'Le Bourgogne rouge qui reste.',
    serve: [
      'Sur une planche, du plus doux au plus fort : brie de Meaux, comté, roquefort.',
      'Un couteau par fromage, pour ne pas mélanger les goûts.',
      'Le reste de pain en corbeille. Le chutney de figue va très bien avec le roquefort.'
    ],
    veg: 'Ces trois fromages AOP sont faits avec de la présure animale. À voir avec elle si ça compte.' },
  { title: 'Dessert', time: 'Avec le café',
    text: 'Ferrero Rocher, et des clémentines si vous les gardez.',
    drink: 'Café ou thé, eau pétillante. Garde un fond de champagne si vous voulez trinquer.',
    serve: [
      'Ferrero Rocher sur une assiette ou en pyramide, au milieu de la table.',
      'Clémentines dans une corbeille à côté.'
    ] }
];

const DRINKS = [
  'Champagne : 2 bouteilles, pour l’apéro.',
  'Bourgogne blanc : 1 bouteille, avec l’entrée au chèvre.',
  'Bourgogne rouge : 3 bouteilles, avec le plat et les fromages.',
  'Pinot noir Expert Club : 1 bouteille, pour la cuisson du bourguignon, pas pour la table.',
  'Sans alcool : 1 l d’eau pétillante, 2 l de jus de pomme, eau du robinet en carafe.',
  'Au frais dès la veille : champagne, vin blanc, eau pétillante, jus.'
];

const TO_CONFIRM = [
  'Le nombre de convives : 7 ou 8. Tout est compté pour 8.',
  'Les allergies des invités. Le Wellington est fait sans noix (allergie de l’hôte). Il reste : lait, œuf, gluten, poisson, crustacés, soja, céleri, et les noisettes des Ferrero Rocher.',
  'Présure animale : le chèvre des feuilletés et les fromages du plateau en contiennent sans doute. À demander à la personne végé.'
];

const LABELS = [
  ['Entier', 'un vrai morceau de foie gras. « Bloc » veut dire reconstitué.'],
  ['E250', 'nitrite. À éviter sur un foie gras.'],
  ['Label Rouge, AOP, IGP, bio', 'de bons repères quand tu hésites.'],
  ['Pur beurre', 'sans margarine ni huile de palme, pour la pâte feuilletée.'],
  ['Gélatine, présure animale', 'pas végétarien.']
];

/* timers : [minutes, nom du minuteur] */
const PREP = [
  { id: 'today', title: 'À la réception des courses', sub: 'Dès que la commande arrive', tasks: [
    { id: 'a1', t: 'Épinards au congélateur ; foie gras, saumon, crevettes et chèvres au plus froid du frigo' },
    { id: 'a4', t: 'Vérifier les placards : farine, huile d’olive, sel, poivre, film alimentaire' },
    { id: 'a5', t: 'Vérifier la cocotte : au moins 6 litres pour le bourguignon, sinon en prévoir deux' },
    { id: 'a2', t: 'Demander leurs allergies aux invités' }
  ] },
  { id: 'eve', title: 'La veille', sub: 'Le 24 décembre : le plus gros du travail', tasks: [
    { id: 'b1', t: 'Bourguignon : le faire en entier (recette dans l’onglet Menu). Réchauffé, il est encore meilleur', timers: [[30, 'Bourguignon qui mijote']] },
    { id: 'b2', t: 'Wellington : cuire la farce, former le boudin dans du film, au frigo' },
    { id: 'b3', t: 'Wellington : décongeler, cuire et bien essorer les épinards, au frigo' },
    { id: 'b4', t: 'Mettre les boissons au frais, réserver le pain' }
  ] },
  { id: 'day', title: 'Le jour du repas', sub: 'Le 25 décembre, dans l’ordre', tasks: [
    { id: 'c1', t: 'Acheter le pain, dresser la table' },
    { id: 'c0', t: 'Vérifier que champagne, vin blanc, eau pétillante et jus sont au frais' },
    { id: 'c2', t: 'Monter le Wellington : épinards, boudin, rouler, souder, beurre fondu. Au frigo' },
    { id: 'c3', t: 'Monter les 8 feuilletés au chèvre, dorer à l’œuf. Au frigo' },
    { id: 'c4', t: 'Sortir les fromages 1 h avant de les servir', timers: [[60, 'Fromages à température']] },
    { id: 'c6', t: 'Sortir le foie gras 15 min avant l’apéro, puis dresser toasts, blinis et crevettes', timers: [[15, 'Foie gras à température']] },
    { id: 'c9', t: 'Pendant l’apéro : feuilletés au chèvre au four, environ 20 min à 200 °C', timers: [[20, 'Feuilletés au chèvre']] },
    { id: 'c5', t: 'Dès qu’ils sortent : Wellington au four, 35 min à 200 °C, puis 5 à 10 min de repos', timers: [[35, 'Wellington au four'], [10, 'Repos du Wellington']] },
    { id: 'c10', t: 'Ouvrir le Bourgogne rouge 30 min avant le plat', timers: [[30, 'Vin rouge ouvert']] },
    { id: 'c7', t: 'Pendant l’entrée : réchauffer le bourguignon à feu doux, préparer la purée', timers: [[20, 'Bourguignon à réchauffer']] },
    { id: 'c8', t: 'Ferrero Rocher et clémentines avec le café' }
  ] }
];
