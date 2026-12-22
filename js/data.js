/* Contenu de l'app : magasins, produits, menu, préparation.
   Toutes les quantités sont écrites pour 10 convives ; l'app les recalcule.
   Aucun stock ici : rien n'a été vérifié en magasin. Les seuls prix sont ceux des
   prospectus Intermarché du 15 au 24 et du 22 au 31 décembre 2026 (champ promo)
   et ceux relevés sur intermarche.com le 22 décembre 2026, magasin Express Paris (champ web).
   Le champ order décrit ce qui est dans la commande en ligne Intermarché du 22 décembre. */
'use strict';

const BASE_GUESTS = 10;

const SHOPS = {
  i: { name: 'Intermarché', full: 'Intermarché Express', note: 'Le gros des courses. Prends le frais en dernier.' },
  n: { name: 'Naturalia', full: 'Naturalia', note: 'Les alternatives végé.' },
  g: { name: 'G20', full: 'G20', note: 'La table, la cuisine, et tout ce qui manque.' },
  p: { name: 'Picard', full: 'Picard', note: 'En dernier, avec un sac isotherme.' },
  j: { name: 'Jour J', full: 'Jour du repas', note: 'À acheter le jour du repas.' }
};
/* Magasins vers lesquels on peut reporter un produit introuvable. */
const MOVE_TO = ['i', 'n', 'g', 'p'];

/* q : [min, max, unité, suffixe] pour 10 convives (recalculé), ou { t: 'texte fixe' }.
   Unités : 'g', 'kg', 'cl', ou un nom au pluriel (ou '') pour ce qui se compte. */
const ITEMS = [
  // ——— Intermarché Express ———
  { id: 'foie', order: '2 × Delpeyrat entier mi-cuit IGP 180 g (26,90 € pièce)',
    web: 'Itinéraire de nos Régions entier du Sud-Ouest cuit au torchon, 270 g : 18,80 € au lieu de 28,49 € (-34 % jusqu’au 24 déc.), sans nitrite dans les ingrédients ; 2 paquets pour 10. Delpeyrat entier mi-cuit IGP, 180 g : 26,90 €, sans nitrite. Attention : les Labeyrie à -34 % sont des blocs.',
    promo: '-34 % en caisse sur les foies gras Labeyrie, jusqu’au 24 déc. (en ligne, seuls des blocs en profitent). Autre piste : Les Thomasines entier mi-cuit IGP Sud-Ouest, 200 g à 14,39 € (sans remise, jusqu’au 31 déc.).',
    shop: 'i', aisle: 'Frais de fête', name: 'Foie gras de canard entier mi-cuit', q: { t: '2 pochons de 180 g' },
    brands: 'Labeyrie, Delpeyrat, Larnaudie, Montfort',
    look: '« Entier », mi-cuit, origine France ou IGP Sud-Ouest.',
    trap: 'E250 (nitrite) dans les ingrédients. « Bloc » = reconstitué. Déconseillés par Que Choisir (déc. 2026) pour leurs additifs : Diamant Noir mi-cuit, Maison Montfort cuit au torchon, Auchan Collection.' },
  { id: 'saumon', order: '2 × Labeyrie Le Norvège 5 tranches (9,29 €)',
    web: 'Labeyrie Le Norvège, 5 tranches (190 g) : 9,29 € ; 2 barquettes pour 10. Odyssée saumon fumé bio, 4 tranches (120 g) : 6,44 €. Delpeyrat sauvage, 8 tranches (200 g) : 9,99 € dont 34 % crédités sur la carte.',
    promo: 'Labeyrie MSC sauvage, 6 tranches (185 g) : 7,39 € au lieu de 11,20 €, jusqu’au 24 déc. L’offre vaut pour d’autres saumons de la gamme : cherche « Le Norvège ». Il faut 2 paquets.',
    shop: 'i', aisle: 'Frais de fête', name: 'Saumon fumé', q: [10, 10, 'tranches'],
    brands: 'Labeyrie « Le Norvège » (valeur sûre)',
    look: 'Label Rouge ou bio, salé au sel sec, fumé au hêtre ou au chêne. Prends la date limite la plus lointaine.' },
  { id: 'blinis', order: '2 × Blini apéro x25 (2,28 €)',
    web: 'Blini apéro x25 : 2,28 € ; Labeyrie cocktail x24 : 1,99 € ; Blini cocktail à l’aneth x20 : 1,49 €. Houmous Blini 200 g : 2,34 €.',
    promo: '-68 % sur le 2e produit L’Atelier Blini (le moins cher des deux), jusqu’au 31 déc. Vaut aussi pour le houmous de la marque.',
    shop: 'i', aisle: 'Frais de fête', name: 'Blinis', q: [50, 50, 'petits'], brands: 'Blini',
    info: 'Une partie servira aux blinis végé au houmous.' },
  { id: 'charc', shop: 'i', aisle: 'Frais de fête', name: 'Charcuterie', q: [200, 300, 'g'], opt: true,
    look: 'Jambon de Bayonne IGP, jambon ibérique ou saucisson Label Rouge.' },

  { id: 'crev', order: '2 × crevettes cuites bio Intermarché 300 g (5,99 €)',
    shop: 'i', aisle: 'Frais de fête', name: 'Crevettes cuites', q: [600, 600, 'g'],
    look: 'Label Rouge ou bio.', info: 'Pour l’apéro, avec citron et mayonnaise. Pas de Label Rouge en ligne : bio à la place.' },

  { id: 'from', order: '2 × comté 24 mois AOP 200 g (5,99 €), 1 × roquefort Société Caves Baragnaudes 150 g (4,79 €), 1 × brie de Meaux AOP au lait cru 200 g (3,44 €)',
    web: 'Comté 12 mois : Entremont 200 g à 4,71 €, Président Montarlier 200 g à 5,85 €. Roquefort : Société AOP 150 g à 3,19 €, Papillon 170 g environ à 4,40 €. Brie de Meaux AOP au lait cru Itinéraire de nos Régions 200 g : 3,44 €. Mont d’or : indisponible en ligne.',
    promo: '« Foire au comté » AOP, de 9 à 30 mois, à partir de 16,99 € le kg, jusqu’au 24 déc. Choisis un 12 mois ou plus.',
    shop: 'i', aisle: 'Fromages et crèmerie', name: 'Plateau de 3 ou 4 fromages', q: [700, 800, 'g', 'au total'],
    look: 'Mont d’or AOP, comté AOP 12 mois ou plus, roquefort Papillon ou Société, brie de Meaux AOP.' },
  { id: 'fromv', shop: 'i', aisle: 'Fromages et crèmerie', name: 'Fromage sans présure animale', q: { t: '1 petit' }, veg: true,
    look: 'Sur l’étiquette : « présure végétale », « coagulant microbien » ou « convient aux végétariens ».',
    trap: '« Présure » sans précision = d’origine animale.' },
  { id: 'beurre', order: '1 × beurre d’Isigny AOP doux 250 g (3,30 €)',
    promo: 'Beurre de baratte Le Gall doux, 250 g : 3,49 €, le 2e à 1,74 €, jusqu’au 31 déc. Ce n’est ni Isigny ni Échiré.',
    shop: 'i', aisle: 'Fromages et crèmerie', name: 'Beurre', q: { t: '250 g' }, brands: 'Isigny Sainte-Mère, Échiré' },
  { id: 'creme', order: '2 × crème fleurette entière 30 % Yoplait 38 cl (2,22 €)',
    shop: 'i', aisle: 'Fromages et crèmerie', name: 'Crème entière', q: [60, 60, 'cl'],
    info: 'Pour 10 : 40 cl pour la sauce, le reste pour la purée.' },
  { id: 'oeufs', order: '1 × boîte de 6 œufs bio fermiers de Loué (4,31 €)',
    shop: 'i', aisle: 'Fromages et crèmerie', name: 'Œufs', q: { t: '6' }, look: 'Plein air ou bio.',
    info: 'Un seul sert à dorer les feuilletés.' },

  { id: 'pate', order: '4 × Marie pur beurre 230 g (1,29 €)',
    web: 'Pur beurre, 230 g : Monique Ranou 1,25 €, Marie 1,29 €. À ce format, prends-en 4.',
    promo: 'Monique Ranou, 230 g : 0,75 €, le 2e à 0,52 €, jusqu’au 24 déc. « Pur beurre » non mentionné : cherche la version pur beurre de la gamme.',
    shop: 'i', aisle: 'Plat végé', name: 'Pâtes feuilletées pur beurre', q: { t: '4 pâtes de 230 g' }, veg: true,
    look: 'Rectangulaires, mention « pur beurre ».', info: 'Pour 2 gros feuilletés : 2 pâtes chacun (dessous et dessus).' },
  { id: 'champ', order: '5 × champignons bruns de Paris 400 g (2,49 €)',
    web: 'Champignons bruns de Paris, France, barquette de 400 g : 2,49 € (4 à 5 barquettes pour 10).',
    shop: 'i', aisle: 'Plat végé', name: 'Champignons', q: [2, 2, 'kg'], veg: true,
    look: 'Fermes et secs.', info: 'Pour 10 : 1,5 kg pour la farce, le reste pour la sauce.' },
  { id: 'marrons', web: 'Marrons entiers en bocal (Gillet Contres 420 g) : indisponibles en ligne. Marrons frais en vrac : 7,99 € le kg. Prévois Naturalia ou Picard en repli.',
    promo: 'Marrons entiers Saint Eloi, 510 g : 5,44 €, le 2e à 3,80 € (9,24 € les deux), jusqu’au 24 déc. Marque du magasin.',
    shop: 'i', aisle: 'Plat végé', name: 'Marrons cuits entiers', q: [800, 800, 'g'], veg: true,
    brands: 'Clément Faugier, Ponthier' },
  { id: 'epin', order: '1 × épinards feuilles Bonduelle surgelés 750 g (2,45 €)',
    web: 'Surgelés en branches Saint Eloi, 1 kg : 1,42 €. Frais 350 g : indisponibles en ligne. Jeunes pousses Florette 100 g : 2,22 €.',
    shop: 'i', aisle: 'Plat végé', name: 'Épinards', q: [500, 500, 'g'], veg: true, info: 'Frais ou surgelés.' },
  { id: 'echal', order: '4 échalotes (0,32 €), 1 tête d’ail (1,50 €), thym Ducros (1,84 €)',
    shop: 'i', aisle: 'Plat végé', name: 'Échalotes, ail, thym', q: { t: '4 échalotes, 1 tête d’ail, thym' }, veg: true },

  { id: 'patate', order: '2,5 kg en vrac (2,95 € le kg)',
    web: 'En vrac, origine France : 2,95 € le kg.',
    shop: 'i', aisle: 'Fruits et légumes', name: 'Patates douces', q: [2, 2.5, 'kg'], veg: true,
    look: 'Fermes, de taille proche pour cuire en même temps.' },
  { id: 'mache', order: '3 × mâche Florette 125 g (2,05 €)',
    shop: 'i', aisle: 'Fruits et légumes', name: 'Mâche', q: [300, 300, 'g'], veg: true, info: 'Pour l’entrée et le fromage.' },
  { id: 'clem', web: 'Clémentine de Corse non trouvée en ligne. Filet de 1 kg, Espagne, catégorie 2 : 1,89 €.',
    shop: 'i', aisle: 'Fruits et légumes', name: 'Clémentines', q: [2, 2, 'kg'], veg: true, look: 'Clémentine de Corse IGP si possible.' },
  { id: 'citron', order: '1 filet de 4 citrons bio (1,99 €)',
    shop: 'i', aisle: 'Fruits et légumes', name: 'Citrons', q: [3, 3, ''], veg: true, info: 'Pour le saumon.' },

  { id: 'figue', web: 'Confit de figues Lucien Georgelin 150 g : indisponible en ligne. Prévois Naturalia ou G20 en repli.',
    shop: 'i', aisle: 'Épicerie et boissons', name: 'Confit de figues', q: { t: '1 pot' }, veg: true, info: 'Pour l’entrée.' },
  { id: 'ferrero', order: '1 × boîte de 30 Ferrero Rocher 375 g (10,24 €)',
    shop: 'i', aisle: 'Épicerie et boissons', name: 'Ferrero Rocher', q: { t: '1 boîte de 30' },
    trap: 'Contient des noisettes : à écarter pour toute personne allergique aux fruits à coque.' },
  { id: 'bulles', order: '2 × champagne Nicolas Feuillatte Grande Réserve brut (33,60 €)',
    web: 'Nicolas Feuillatte Grande Réserve brut : 33,60 € en ligne, bien plus que les 20,11 € du prospectus : compare en rayon. Crémant de Loire : Expert Club 5,55 €, Lacheteau 7,62 €. Crémant d’Alsace bio Expert Club : 7,84 €.',
    promo: 'Nicolas Feuillatte brut : 20,11 € au lieu de 22,35 €. Crémant d’Alsace Expert Club : 5,99 €, le 2e à 3,59 €. Jusqu’au 24 déc. Avec la carte : 10 € en bon d’achat tous les 30 € d’alcools, du 21 au 24 déc. (conditions en caisse).',
    shop: 'i', aisle: 'Épicerie et boissons', name: 'Champagne ou crémant', q: [2, 2, 'bouteilles'],
    brands: 'Nicolas Feuillatte, ou un crémant d’Alsace ou de Loire' },
  { id: 'vin', order: '2 × Haut-Médoc Château Larose Trintaudon, cru bourgeois supérieur (16,34 €), 1 × Bourgogne Chardonnay Expert Club (7,17 €)',
    promo: 'Juliénas Expert Club : 6,49 € dont 1,30 € crédité sur la carte (jusqu’au 31 déc.). Médoc Cru Bourgeois 2018 Château L’Argenteyre : 7,99 €. Sauternes 2018 Château Delmond, pour le foie gras : 16,90 €. Jusqu’au 24 déc.',
    shop: 'i', aisle: 'Épicerie et boissons', name: 'Vin', q: [3, 4, 'bouteilles'] },
  { id: 'eau', order: '6 × Evian 1,5 l (3,64 € le pack), 6 × San Pellegrino 1 l, 2 × pur jus de pomme bio Ethiquable 1 l (3,89 €)',
    promo: 'Orangina ou Oasis thé pêche 1,5 l : le 2e à -50 %, jusqu’au 24 déc.',
    shop: 'i', aisle: 'Épicerie et boissons', name: 'Eau et boissons sans alcool', q: [6, 8, 'bouteilles'] },

  // ——— Naturalia ———
  { id: 'faux', shop: 'n', aisle: 'Alternatives végé', name: 'Faux gras végétal', q: { t: '1 pot' }, veg: true,
    brands: 'Gaia, Tartex', info: 'Sinon : le Délice végétal de Picard.' },
  { id: 'houm', order: '1 × houmous Blini 200 g (2,34 €), dans la commande Intermarché',
    shop: 'i', aisle: 'Alternatives végé', name: 'Houmous ou tartinade de légumes', q: { t: '1 ou 2 pots' }, veg: true,
    info: 'Pour les blinis végé.' },
  { id: 'bouil', shop: 'n', aisle: 'Alternatives végé', name: 'Bouillon de légumes', q: { t: '1 boîte' }, veg: true, info: 'Pour la sauce.' },
  { id: 'velou', shop: 'n', aisle: 'Alternatives végé', name: 'Velouté de châtaignes', q: { t: '1 brique' }, veg: true, opt: true,
    info: 'Seulement s’il n’y a pas de faux gras.' },

  // ——— G20 ———
  { id: 'serv', shop: 'g', aisle: 'Table et cuisine', name: 'Serviettes', q: { t: '1 paquet' } },
  { id: 'papier', shop: 'g', aisle: 'Table et cuisine', name: 'Papier cuisson', q: { t: '1 rouleau' } },
  { id: 'sacs', shop: 'g', aisle: 'Table et cuisine', name: 'Sacs poubelle', q: { t: '1 rouleau' } },
  { id: 'boug', shop: 'g', aisle: 'Table et cuisine', name: 'Bougies', q: { t: 'Quelques-unes' } },

  // ——— Picard ———
  { id: 'hari', shop: 'p', aisle: 'Surgelés', name: 'Haricots verts extra-fins', q: [1.5, 1.5, 'kg'], veg: true },
  { id: 'goug', shop: 'p', aisle: 'Surgelés', name: 'Gougères ou feuilletés apéro', q: [30, 40, 'pièces'],
    trap: 'Vérifie qu’ils sont sans viande (lardons, jambon).' },
  { id: 'buche', web: 'Chez Intermarché : bûches glacées Nestlé 540 g à 5,99 € (8 parfums), Adélie citron meringuée à 3,49 €.',
    promo: 'Alternative chez Intermarché, jusqu’au 24 déc. : bûche glacée Nestlé 3 chocolats, 540 g, 5,99 € ; bûche pâtissière poire chocolat 6 parts, 13,99 €. Gélatine à vérifier.',
    shop: 'p', aisle: 'Surgelés', name: 'Bûches', q: { t: '2 bûches de 6 parts' },
    trap: 'Au moins une sans gélatine, pour la personne végé.', info: 'Pour 10 : 2 bûches de 6 parts.' },

  // ——— Jour du repas ———
  { id: 'pain', shop: 'j', aisle: 'Boulangerie', name: 'Baguettes', q: [4, 5, ''], veg: true,
    info: 'À réserver la veille si possible.' }
];

const MENU = [
  { title: 'Apéro', text: 'Blinis au saumon fumé, crevettes, gougères, charcuterie (facultative).', veg: 'Blinis au houmous. Gougères : vérifier qu’elles sont sans viande.' },
  { title: 'Entrée', text: 'Foie gras, pain toasté, confit de figues, mâche.', veg: 'Faux gras végétal, ou velouté de châtaignes.' },
  { title: 'Plat', badge: '100 % végé pour tous', text: '2 gros feuilletés champignons, marrons et épinards, sauce crémeuse aux champignons, purée de patate douce, haricots verts.' },
  { title: 'Fromages', text: '3 ou 4 fromages, avec de la mâche.', veg: 'Au moins un fromage sans présure animale.' },
  { title: 'Dessert', text: '2 bûches, clémentines, Ferrero Rocher.', veg: 'Une bûche sans gélatine.' }
];

const TO_CONFIRM = [
  'La date du repas : le 24 ou le 25.',
  'Les allergies des invités. Les noix sont retirées du menu (allergie de l’hôte). Il reste : lait, œuf, gluten, poisson, crustacés, sésame (houmous), et les noisettes des Ferrero Rocher.',
  'Si la personne végé mange du poisson.'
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
  { id: 'today', title: 'Aujourd’hui', sub: 'En rentrant des courses', tasks: [
    { id: 'a1', t: 'Surgelés au congélateur, foie gras et saumon au plus froid du frigo' },
    { id: 'a2', t: 'Demander les allergies, et si la personne végé mange du poisson' },
    { id: 'a3', t: 'Vérifier la place dans le four, les assiettes et les chaises' }
  ] },
  { id: 'eve', title: 'La veille', sub: 'Le plus gros du travail', tasks: [
    { id: 'b1', t: 'Cuire les champignons avec échalotes et ail, jusqu’à évaporation de l’eau' },
    { id: 'b2', t: 'Ajouter marrons, épinards bien essorés et thym, puis mettre au frais (sans noix)' },
    { id: 'b3', t: 'Préparer la purée de patate douce' },
    { id: 'b4', t: 'Mettre les boissons au frais, réserver le pain' }
  ] },
  { id: 'day', title: 'Le jour du repas', sub: 'Dans l’ordre', tasks: [
    { id: 'c1', t: 'Acheter le pain, dresser la table' },
    { id: 'c2', t: 'Monter les 2 feuilletés, dorer à l’œuf, garder au frais' },
    { id: 'c3', t: 'Préparer la sauce : champignons, bouillon, crème' },
    { id: 'c4', t: 'Sortir les fromages 1 h avant de les servir', timers: [[60, 'Fromages à température']] },
    { id: 'c5', t: 'Pendant l’apéro : feuilletés au four, 35 à 40 min à 190 °C', timers: [[35, 'Feuilletés au four'], [40, 'Feuilletés au four']] },
    { id: 'c6', t: 'Sortir le foie gras 15 min avant l’entrée', timers: [[15, 'Foie gras à température']] },
    { id: 'c7', t: 'Réchauffer la purée, cuire les haricots verts' },
    { id: 'c8', t: 'Sortir les bûches selon le temps indiqué sur la boîte' }
  ] }
];
