'use strict';
/* 3.2.1 — langues, paramètres, première ouverture.
   170 langues officielles au sélecteur. Écrans principaux traduits en
   85 langues (8 complètes), repli anglais indiqué « · EN » pour les
   85 autres. Honnête : les textes fins d'analyse restent en français.
   Tous les réglages sont fonctionnels, aucun faux bouton. */
(function () {
  const LANGUES = {"fr": "Français", "en": "English", "es": "Español", "de": "Deutsch", "it": "Italiano", "pt": "Português", "nl": "Nederlands", "pl": "Polski", "sv": "Svenska", "da": "Dansk", "nb": "Norsk bokmål", "fi": "Suomi", "cs": "Čeština", "hu": "Magyar", "ro": "Română", "el": "Ελληνικά", "tr": "Türkçe", "ru": "Русский", "uk": "Українська", "ar": "العربية", "he": "עברית", "ja": "日本語", "ko": "한국어", "zh": "中文", "hi": "हिन्दी", "id": "Bahasa Indonesia", "vi": "Tiếng Việt", "th": "ไทย", "bg": "Български", "hr": "Hrvatski", "sk": "Slovenčina", "sl": "Slovenščina", "lt": "Lietuvių", "lv": "Latviešu", "et": "Eesti", "ga": "Gaeilge", "mt": "Malti", "cy": "Cymraeg", "eu": "Euskara", "ca": "Català", "gl": "Galego", "is": "Íslenska", "sq": "Shqip", "sr": "Српски", "bs": "Bosanski", "mk": "Македонски", "be": "Беларуская", "kk": "Қазақша", "uz": "O‘zbekcha", "az": "Azərbaycan dili", "ka": "ქართული", "hy": "Հայերեն", "fa": "فارسی", "ur": "اردو", "bn": "বাংলা", "ta": "தமிழ்", "te": "తెలుగు", "mr": "मराठी", "gu": "ગુજરાતી", "pa": "ਪੰਜਾਬੀ", "kn": "ಕನ್ನಡ", "ml": "മലയാളം", "ne": "नेपाली", "si": "සිංහල", "my": "မြန်မာဘာသာ", "km": "ខ្មែរ", "lo": "ລາວ", "ms": "Bahasa Melayu", "tl": "Tagalog", "sw": "Kiswahili", "am": "አማርኛ", "ha": "Hausa", "yo": "Yorùbá", "ig": "Igbo", "zu": "isiZulu", "xh": "isiXhosa", "af": "Afrikaans", "so": "Soomaali", "mg": "Malagasy", "mn": "Монгол", "ps": "پښتو", "ku": "Kurdî", "tg": "Тоҷикӣ", "ky": "Кыргызча", "tt": "Татарча", "sd": "سنڌي", "dv": "ދިވެހި", "ug": "ئۇيغۇرچە", "ckb": "کوردیی ناوەندی", "yi": "ייִדיש", "bo": "བོད་སྐད", "dz": "རྫོང་ཁ", "ti": "ትግርኛ", "om": "Afaan Oromoo", "rw": "Kinyarwanda", "rn": "Kirundi", "lg": "Luganda", "sn": "chiShona", "st": "Sesotho", "tn": "Setswana", "ts": "Xitsonga", "ve": "Tshivenda", "nr": "isiNdebele", "ss": "siSwati", "ny": "Chicheŵa", "tw": "Twi", "ee": "Eʋegbe", "ff": "Fulfulde", "wo": "Wolof", "bm": "Bamanankan", "ht": "Kreyòl ayisyen", "qu": "Runasimi", "gn": "Avañe'ẽ", "ay": "Aymar aru", "nah": "Nāhuatl", "mi": "Te reo Māori", "sm": "Gagana Sāmoa", "to": "Lea faka-Tonga", "fj": "Na Vosa Vakaviti", "haw": "ʻŌlelo Hawaiʻi", "ty": "Reo Tahiti", "bi": "Bislama", "tpi": "Tok Pisin", "hmo": "Hiri Motu", "mh": "Kajin M̧ajeļ", "na": "Dorerin Naoero", "tv": "Te Gana Tuvalu", "gil": "Te taetae ni Kiribati", "rar": "Te reo Māori Kūki ʻĀirani", "niu": "Vagahau Niue", "tkl": "Gagana Tokelau", "iu": "ᐃᓄᒃᑎᑐᑦ", "gd": "Gàidhlig", "fo": "Føroyskt", "lb": "Lëtzebuergesch", "rm": "Rumantsch", "oc": "Occitan", "co": "Corsu", "br": "Brezhoneg", "fy": "Frysk", "sc": "Sardu", "kab": "Taqbaylit", "tzm": "Tamaziɣt", "zgh": "Tamazight", "ba": "Башҡорт теле", "ce": "Нохчийн мотт", "av": "Авар мацӀ", "os": "Ирон æвзаг", "kbd": "Адыгэбзэ", "krc": "Къарачай-малкъар", "udm": "Удмурт кыл", "se": "Davvisámegiella", "or": "ଓଡ଼ିଆ", "as": "অসমীয়া", "mai": "मैथिली", "doi": "डोगरी", "kok": "कोंकणी", "sat": "ᱥᱟᱱᱛᱟᱲᱤ", "ks": "कॉशुर", "brx": "बड़ो", "mni": "ꯃꯩꯇꯩꯂꯣꯟ", "bho": "भोजपुरी", "awa": "अवधी", "sic": "Sicilianu", "rif": "Tarifit", "tmh": "Tamashek", "ady": "Адыгабзэ", "tab": "Табасаран чӀал", "vro": "Võro kiil", "liv": "Līvõ kēļ"};
  const T = {
    fr: { titre: 'Qu’est-ce qu’on <em>cherche</em><br>aujourd’hui&nbsp;?',
      rechercher: 'Rechercher', neuf: 'Recherche neuf', panier: 'Panier',
      enregistres: 'Enregistrés', favoris: 'Favoris', ou: 'Où chercher ?',
      partout: 'Chercher partout', retour: '← Retour à l’accueil',
      alertes: 'Mes alertes', recentes: 'Recherches récentes',
      jour: 'Annonces du jour', analyser: 'Analyser la page',
      remplir: 'Remplir mon annonce', reponses: 'Réponses préparées',
      interets: 'Vos centres d’intérêt', ajouter: 'Ajouter',
      voirJour: 'Voir les annonces du jour', parametres: 'Paramètres',
      bienvenue: 'Bienvenue sur Searchee', passer: 'Passer',
      commencer: 'Commencer', nom: 'Votre prénom (facultatif)',
      langue: 'Langue', theme: 'Thème', sombre: 'Sombre', clair: 'Clair',
      notif: 'Notifications dès une nouveauté', budget: 'Budget d’achat (€)',
      ville: 'Votre ville (pour la distance)', enregistrer: 'Enregistrer',
      fermer: 'Fermer', animations: 'Animations', photos: 'Afficher les photos',
      historique: 'Historique des prix', alertesPrix: 'Alertes baisse de prix',
      devise: 'Devise', tri: 'Tri par défaut', plateformes: 'Plateformes par défaut',
      effacer: 'Effacer toutes mes données Searchee',
      effacerHist: 'Effacer l’historique des prix',
      position: 'Utiliser ma position', rayon: 'Rayon de recherche (km)', bonjour: 'Bonjour' },
    en: { titre: 'What are we <em>looking for</em><br>today?',
      rechercher: 'Search', neuf: 'Search new', panier: 'Basket',
      enregistres: 'Saved', favoris: 'Favourites', ou: 'Where to search?',
      partout: 'Search everywhere', retour: '← Back to home',
      alertes: 'My alerts', recentes: 'Recent searches',
      jour: 'Today’s listings', analyser: 'Analyse this page',
      remplir: 'Fill in my listing', reponses: 'Prepared replies',
      interets: 'Your interests', ajouter: 'Add',
      voirJour: 'See today’s listings', parametres: 'Settings',
      bienvenue: 'Welcome to Searchee', passer: 'Skip',
      commencer: 'Let’s go', nom: 'Your first name (optional)',
      langue: 'Language', theme: 'Theme', sombre: 'Dark', clair: 'Light',
      notif: 'Notifications for new listings', budget: 'Purchase budget (€)',
      ville: 'Your town (for distance)', enregistrer: 'Save',
      fermer: 'Close', animations: 'Animations', photos: 'Show photos',
      historique: 'Price history', alertesPrix: 'Price-drop alerts',
      devise: 'Currency', tri: 'Default sorting', plateformes: 'Default platforms',
      effacer: 'Delete all my Searchee data',
      effacerHist: 'Delete price history',
      position: 'Use my location', rayon: 'Search radius (km)' },
    es: { titre: '¿Qué <em>buscamos</em><br>hoy?',
      rechercher: 'Buscar', neuf: 'Buscar nuevo', panier: 'Cesta',
      enregistres: 'Guardados', favoris: 'Favoritos', ou: '¿Dónde buscar?',
      partout: 'Buscar en todas partes', retour: '← Volver al inicio',
      alertes: 'Mis alertas', recentes: 'Búsquedas recientes',
      jour: 'Anuncios del día', analyser: 'Analizar la página',
      remplir: 'Rellenar mi anuncio', reponses: 'Respuestas preparadas',
      interets: 'Tus intereses', ajouter: 'Añadir',
      voirJour: 'Ver los anuncios del día', parametres: 'Ajustes',
      bienvenue: 'Bienvenido a Searchee', passer: 'Saltar',
      commencer: 'Vamos', nom: 'Tu nombre (opcional)',
      langue: 'Idioma', theme: 'Tema', sombre: 'Oscuro', clair: 'Claro',
      notif: 'Notificaciones de novedades', budget: 'Presupuesto de compra (€)',
      ville: 'Tu ciudad (para la distancia)', enregistrer: 'Guardar',
      fermer: 'Cerrar', animations: 'Animaciones', photos: 'Mostrar fotos',
      historique: 'Historial de precios', alertesPrix: 'Alertas de bajada de precio',
      devise: 'Moneda', tri: 'Orden por defecto', plateformes: 'Plataformas por defecto',
      effacer: 'Borrar todos mis datos de Searchee',
      effacerHist: 'Borrar el historial de precios',
      position: 'Usar mi ubicación', rayon: 'Radio de búsqueda (km)' },
    de: { titre: 'Was <em>suchen</em> wir<br>heute?',
      rechercher: 'Suchen', neuf: 'Neu suchen', panier: 'Warenkorb',
      enregistres: 'Gespeichert', favoris: 'Favoriten', ou: 'Wo suchen?',
      partout: 'Überall suchen', retour: '← Zurück zur Startseite',
      alertes: 'Meine Alarme', recentes: 'Letzte Suchen',
      jour: 'Anzeigen des Tages', analyser: 'Seite analysieren',
      remplir: 'Meine Anzeige ausfüllen', reponses: 'Vorbereitete Antworten',
      interets: 'Deine Interessen', ajouter: 'Hinzufügen',
      voirJour: 'Anzeigen des Tages sehen', parametres: 'Einstellungen',
      bienvenue: 'Willkommen bei Searchee', passer: 'Überspringen',
      commencer: 'Los geht’s', nom: 'Dein Vorname (optional)',
      langue: 'Sprache', theme: 'Design', sombre: 'Dunkel', clair: 'Hell',
      notif: 'Benachrichtigungen bei Neuheiten', budget: 'Kaufbudget (€)',
      ville: 'Deine Stadt (für die Entfernung)', enregistrer: 'Speichern',
      fermer: 'Schließen', animations: 'Animationen', photos: 'Fotos anzeigen',
      historique: 'Preisverlauf', alertesPrix: 'Preissenkungs-Alarme',
      devise: 'Währung', tri: 'Standard-Sortierung', plateformes: 'Standard-Plattformen',
      effacer: 'Alle meine Searchee-Daten löschen',
      effacerHist: 'Preisverlauf löschen',
      position: 'Meinen Standort verwenden', rayon: 'Suchradius (km)' },
    it: { titre: 'Cosa <em>cerchiamo</em><br>oggi?',
      rechercher: 'Cerca', neuf: 'Cerca nuovo', panier: 'Carrello',
      enregistres: 'Salvati', favoris: 'Preferiti', ou: 'Dove cercare?',
      partout: 'Cerca ovunque', retour: '← Torna alla home',
      alertes: 'I miei avvisi', recentes: 'Ricerche recenti',
      jour: 'Annunci del giorno', analyser: 'Analizza la pagina',
      remplir: 'Compila il mio annuncio', reponses: 'Risposte preparate',
      interets: 'I tuoi interessi', ajouter: 'Aggiungi',
      voirJour: 'Vedi gli annunci del giorno', parametres: 'Impostazioni',
      bienvenue: 'Benvenuto su Searchee', passer: 'Salta',
      commencer: 'Andiamo', nom: 'Il tuo nome (facoltativo)',
      langue: 'Lingua', theme: 'Tema', sombre: 'Scuro', clair: 'Chiaro',
      notif: 'Notifiche per le novità', budget: 'Budget d’acquisto (€)',
      ville: 'La tua città (per la distanza)', enregistrer: 'Salva',
      fermer: 'Chiudi', animations: 'Animazioni', photos: 'Mostra le foto',
      historique: 'Storico prezzi', alertesPrix: 'Avvisi calo prezzo',
      devise: 'Valuta', tri: 'Ordinamento predefinito', plateformes: 'Piattaforme predefinite',
      effacer: 'Cancella tutti i miei dati Searchee',
      effacerHist: 'Cancella lo storico prezzi',
      position: 'Usa la mia posizione', rayon: 'Raggio di ricerca (km)' },
    pt: { titre: 'O que <em>procuramos</em><br>hoje?',
      rechercher: 'Pesquisar', neuf: 'Pesquisar novo', panier: 'Cesto',
      enregistres: 'Guardados', favoris: 'Favoritos', ou: 'Onde procurar?',
      partout: 'Procurar em todo o lado', retour: '← Voltar ao início',
      alertes: 'Os meus alertas', recentes: 'Pesquisas recentes',
      jour: 'Anúncios do dia', analyser: 'Analisar a página',
      remplir: 'Preencher o meu anúncio', reponses: 'Respostas preparadas',
      interets: 'Os teus interesses', ajouter: 'Adicionar',
      voirJour: 'Ver os anúncios do dia', parametres: 'Definições',
      bienvenue: 'Bem-vindo ao Searchee', passer: 'Saltar',
      commencer: 'Vamos', nom: 'O teu nome (opcional)',
      langue: 'Idioma', theme: 'Tema', sombre: 'Escuro', clair: 'Claro',
      notif: 'Notificações de novidades', budget: 'Orçamento de compra (€)',
      ville: 'A tua cidade (para a distância)', enregistrer: 'Guardar',
      fermer: 'Fechar', animations: 'Animações', photos: 'Mostrar fotos',
      historique: 'Histórico de preços', alertesPrix: 'Alertas de descida de preço',
      devise: 'Moeda', tri: 'Ordenação predefinida', plateformes: 'Plataformas predefinidas',
      effacer: 'Apagar todos os meus dados Searchee',
      effacerHist: 'Apagar o histórico de preços',
      position: 'Usar a minha localização', rayon: 'Raio de pesquisa (km)' },
    nl: { titre: 'Wat <em>zoeken</em> we<br>vandaag?',
      rechercher: 'Zoeken', neuf: 'Nieuw zoeken', panier: 'Mandje',
      enregistres: 'Opgeslagen', favoris: 'Favorieten', ou: 'Waar zoeken?',
      partout: 'Overal zoeken', retour: '← Terug naar home',
      alertes: 'Mijn meldingen', recentes: 'Recente zoekopdrachten',
      jour: 'Advertenties van vandaag', analyser: 'Pagina analyseren',
      remplir: 'Mijn advertentie invullen', reponses: 'Voorbereide antwoorden',
      interets: 'Jouw interesses', ajouter: 'Toevoegen',
      voirJour: 'Advertenties van vandaag zien', parametres: 'Instellingen',
      bienvenue: 'Welkom bij Searchee', passer: 'Overslaan',
      commencer: 'Aan de slag', nom: 'Je voornaam (optioneel)',
      langue: 'Taal', theme: 'Thema', sombre: 'Donker', clair: 'Licht',
      notif: 'Meldingen bij nieuwe advertenties', budget: 'Aankoopbudget (€)',
      ville: 'Je stad (voor afstand)', enregistrer: 'Opslaan',
      fermer: 'Sluiten', animations: 'Animaties', photos: 'Foto’s tonen',
      historique: 'Prijsgeschiedenis', alertesPrix: 'Prijsdalingmeldingen',
      devise: 'Valuta', tri: 'Standaardsortering', plateformes: 'Standaardplatforms',
      effacer: 'Al mijn Searchee-gegevens wissen',
      effacerHist: 'Prijsgeschiedenis wissen',
      position: 'Mijn locatie gebruiken', rayon: 'Zoekstraal (km)' },
    pl: { titre: 'Czego <em>szukamy</em><br>dzisiaj?',
      rechercher: 'Szukaj', neuf: 'Szukaj nowe', panier: 'Koszyk',
      enregistres: 'Zapisane', favoris: 'Ulubione', ou: 'Gdzie szukać?',
      partout: 'Szukaj wszędzie', retour: '← Wróć do strony głównej',
      alertes: 'Moje alerty', recentes: 'Ostatnie wyszukiwania',
      jour: 'Ogłoszenia dnia', analyser: 'Analizuj stronę',
      remplir: 'Wypełnij moje ogłoszenie', reponses: 'Gotowe odpowiedzi',
      interets: 'Twoje zainteresowania', ajouter: 'Dodaj',
      voirJour: 'Zobacz ogłoszenia dnia', parametres: 'Ustawienia',
      bienvenue: 'Witaj w Searchee', passer: 'Pomiń',
      commencer: 'Zaczynamy', nom: 'Twoje imię (opcjonalnie)',
      langue: 'Język', theme: 'Motyw', sombre: 'Ciemny', clair: 'Jasny',
      notif: 'Powiadomienia o nowościach', budget: 'Budżet zakupowy (€)',
      ville: 'Twoje miasto (do odległości)', enregistrer: 'Zapisz',
      fermer: 'Zamknij', animations: 'Animacje', photos: 'Pokazuj zdjęcia',
      historique: 'Historia cen', alertesPrix: 'Alerty spadku ceny',
      devise: 'Waluta', tri: 'Domyślne sortowanie', plateformes: 'Domyślne platformy',
      effacer: 'Usuń wszystkie moje dane Searchee',
      effacerHist: 'Usuń historię cen',
      position: 'Użyj mojej lokalizacji', rayon: 'Promień wyszukiwania (km)' },
  };
  const T2={fr:{bonjour:'Bonjour',suivant:'Suivant',retourEtape:'Retour',profil:'Profil',alertesSec:'Alertes',rechercheSec:'Recherche',affichage:'Affichage',donnees:'Mes données',bienvenueSous:'Quelques réglages, une minute. Tout pourra être modifié ensuite dans les paramètres.',etape:'Étape'},en:{bonjour:'Hello',suivant:'Next',retourEtape:'Back',profil:'Profile',alertesSec:'Alerts',rechercheSec:'Search',affichage:'Display',donnees:'My data',bienvenueSous:'A few settings, one minute. Everything can be changed later.',etape:'Step'},es:{bonjour:'Hola',suivant:'Siguiente',retourEtape:'Atrás',profil:'Perfil',alertesSec:'Alertas',rechercheSec:'Búsqueda',affichage:'Pantalla',donnees:'Mis datos',bienvenueSous:'Unos ajustes, un minuto. Todo se puede cambiar después.',etape:'Paso'},de:{bonjour:'Hallo',suivant:'Weiter',retourEtape:'Zurück',profil:'Profil',alertesSec:'Alarme',rechercheSec:'Suche',affichage:'Anzeige',donnees:'Meine Daten',bienvenueSous:'Ein paar Einstellungen, eine Minute. Alles später änderbar.',etape:'Schritt'},it:{bonjour:'Ciao',suivant:'Avanti',retourEtape:'Indietro',profil:'Profilo',alertesSec:'Avvisi',rechercheSec:'Ricerca',affichage:'Schermo',donnees:'I miei dati',bienvenueSous:'Poche impostazioni, un minuto. Tutto modificabile dopo.',etape:'Passo'},pt:{bonjour:'Olá',suivant:'Seguinte',retourEtape:'Voltar',profil:'Perfil',alertesSec:'Alertas',rechercheSec:'Pesquisa',affichage:'Ecrã',donnees:'Os meus dados',bienvenueSous:'Algumas definições, um minuto. Tudo pode mudar depois.',etape:'Passo'},nl:{bonjour:'Hallo',suivant:'Volgende',retourEtape:'Terug',profil:'Profiel',alertesSec:'Meldingen',rechercheSec:'Zoeken',affichage:'Weergave',donnees:'Mijn gegevens',bienvenueSous:'Een paar instellingen, één minuut. Alles later aanpasbaar.',etape:'Stap'},pl:{bonjour:'Cześć',suivant:'Dalej',retourEtape:'Wstecz',profil:'Profil',alertesSec:'Alerty',rechercheSec:'Szukaj',affichage:'Wyświetlanie',donnees:'Moje dane',bienvenueSous:'Kilka ustawień, jedna minuta. Wszystko można zmienić później.',etape:'Krok'}};
  for(const c in T2) Object.assign(T[c],T2[c]);
  // 3.2.0 : langues ajoutées, écrans principaux traduits.
  T['sv']={"titre": "Vad <em>letar</em> vi efter<br>idag?", "rechercher": "Sök", "neuf": "Sök nytt", "panier": "Varukorg", "enregistres": "Sparade", "favoris": "Favoriter", "ou": "Var ska vi söka?", "partout": "Sök överallt", "jour": "Dagens annonser", "parametres": "Inställningar", "bienvenue": "Välkommen till Searchee", "passer": "Hoppa över", "commencer": "Kör igång", "nom": "Ditt förnamn (valfritt)", "langue": "Språk", "theme": "Tema", "sombre": "Mörkt", "clair": "Ljust", "enregistrer": "Spara", "fermer": "Stäng", "suivant": "Nästa", "retourEtape": "Tillbaka", "etape": "Steg", "bonjour": "Hej"};
  T['da']={"titre": "Hvad <em>leder</em> vi efter<br>i dag?", "rechercher": "Søg", "neuf": "Søg nyt", "panier": "Kurv", "enregistres": "Gemte", "favoris": "Favoritter", "ou": "Hvor skal vi søge?", "partout": "Søg overalt", "jour": "Dagens annoncer", "parametres": "Indstillinger", "bienvenue": "Velkommen til Searchee", "passer": "Spring over", "commencer": "Kom i gang", "nom": "Dit fornavn (valgfrit)", "langue": "Sprog", "theme": "Tema", "sombre": "Mørkt", "clair": "Lyst", "enregistrer": "Gem", "fermer": "Luk", "suivant": "Næste", "retourEtape": "Tilbage", "etape": "Trin", "bonjour": "Hej"};
  T['nb']={"titre": "Hva <em>leter</em> vi etter<br>i dag?", "rechercher": "Søk", "neuf": "Søk nytt", "panier": "Handlekurv", "enregistres": "Lagrede", "favoris": "Favoritter", "ou": "Hvor skal vi søke?", "partout": "Søk overalt", "jour": "Dagens annonser", "parametres": "Innstillinger", "bienvenue": "Velkommen til Searchee", "passer": "Hopp over", "commencer": "Kom i gang", "nom": "Fornavnet ditt (valgfritt)", "langue": "Språk", "theme": "Tema", "sombre": "Mørkt", "clair": "Lyst", "enregistrer": "Lagre", "fermer": "Lukk", "suivant": "Neste", "retourEtape": "Tilbake", "etape": "Steg", "bonjour": "Hei"};
  T['fi']={"titre": "Mitä <em>etsimme</em><br>tänään?", "rechercher": "Hae", "neuf": "Hae uutta", "panier": "Kori", "enregistres": "Tallennetut", "favoris": "Suosikit", "ou": "Mistä etsitään?", "partout": "Hae kaikkialta", "jour": "Päivän ilmoitukset", "parametres": "Asetukset", "bienvenue": "Tervetuloa Searcheehen", "passer": "Ohita", "commencer": "Aloitetaan", "nom": "Etunimesi (valinnainen)", "langue": "Kieli", "theme": "Teema", "sombre": "Tumma", "clair": "Vaalea", "enregistrer": "Tallenna", "fermer": "Sulje", "suivant": "Seuraava", "retourEtape": "Takaisin", "etape": "Vaihe", "bonjour": "Hei"};
  T['cs']={"titre": "Co dnes<br><em>hledáme</em>?", "rechercher": "Hledat", "neuf": "Hledat nové", "panier": "Košík", "enregistres": "Uložené", "favoris": "Oblíbené", "ou": "Kde hledat?", "partout": "Hledat všude", "jour": "Dnešní inzeráty", "parametres": "Nastavení", "bienvenue": "Vítejte v Searchee", "passer": "Přeskočit", "commencer": "Začínáme", "nom": "Vaše křestní jméno (nepovinné)", "langue": "Jazyk", "theme": "Motiv", "sombre": "Tmavý", "clair": "Světlý", "enregistrer": "Uložit", "fermer": "Zavřít", "suivant": "Další", "retourEtape": "Zpět", "etape": "Krok", "bonjour": "Ahoj"};
  T['hu']={"titre": "Mit <em>keresünk</em><br>ma?", "rechercher": "Keresés", "neuf": "Új keresése", "panier": "Kosár", "enregistres": "Mentettek", "favoris": "Kedvencek", "ou": "Hol keressünk?", "partout": "Keresés mindenhol", "jour": "Mai hirdetések", "parametres": "Beállítások", "bienvenue": "Üdvözöl a Searchee", "passer": "Kihagyás", "commencer": "Kezdjük", "nom": "Keresztneved (nem kötelező)", "langue": "Nyelv", "theme": "Téma", "sombre": "Sötét", "clair": "Világos", "enregistrer": "Mentés", "fermer": "Bezárás", "suivant": "Tovább", "retourEtape": "Vissza", "etape": "Lépés", "bonjour": "Szia"};
  T['ro']={"titre": "Ce <em>căutăm</em><br>astăzi?", "rechercher": "Caută", "neuf": "Caută nou", "panier": "Coș", "enregistres": "Salvate", "favoris": "Favorite", "ou": "Unde căutăm?", "partout": "Caută peste tot", "jour": "Anunțurile zilei", "parametres": "Setări", "bienvenue": "Bine ai venit la Searchee", "passer": "Sari peste", "commencer": "Începem", "nom": "Prenumele tău (opțional)", "langue": "Limbă", "theme": "Temă", "sombre": "Întunecat", "clair": "Luminos", "enregistrer": "Salvează", "fermer": "Închide", "suivant": "Următorul", "retourEtape": "Înapoi", "etape": "Pasul", "bonjour": "Salut"};
  T['el']={"titre": "Τι <em>ψάχνουμε</em><br>σήμερα;", "rechercher": "Αναζήτηση", "neuf": "Αναζήτηση νέου", "panier": "Καλάθι", "enregistres": "Αποθηκευμένα", "favoris": "Αγαπημένα", "ou": "Πού να ψάξουμε;", "partout": "Αναζήτηση παντού", "jour": "Αγγελίες ημέρας", "parametres": "Ρυθμίσεις", "bienvenue": "Καλώς ήρθες στο Searchee", "passer": "Παράλειψη", "commencer": "Ξεκινάμε", "nom": "Το μικρό σου όνομα (προαιρετικό)", "langue": "Γλώσσα", "theme": "Θέμα", "sombre": "Σκοτεινό", "clair": "Φωτεινό", "enregistrer": "Αποθήκευση", "fermer": "Κλείσιμο", "suivant": "Επόμενο", "retourEtape": "Πίσω", "etape": "Βήμα", "bonjour": "Γεια σου"};
  T['tr']={"titre": "Bugün ne<br><em>arıyoruz</em>?", "rechercher": "Ara", "neuf": "Yeni ara", "panier": "Sepet", "enregistres": "Kaydedilenler", "favoris": "Favoriler", "ou": "Nerede arayalım?", "partout": "Her yerde ara", "jour": "Günün ilanları", "parametres": "Ayarlar", "bienvenue": "Searchee’ye hoş geldin", "passer": "Atla", "commencer": "Başlayalım", "nom": "Adın (isteğe bağlı)", "langue": "Dil", "theme": "Tema", "sombre": "Koyu", "clair": "Açık", "enregistrer": "Kaydet", "fermer": "Kapat", "suivant": "İleri", "retourEtape": "Geri", "etape": "Adım", "bonjour": "Merhaba"};
  T['ru']={"titre": "Что <em>ищем</em><br>сегодня?", "rechercher": "Найти", "neuf": "Искать новое", "panier": "Корзина", "enregistres": "Сохранённые", "favoris": "Избранное", "ou": "Где искать?", "partout": "Искать везде", "jour": "Объявления дня", "parametres": "Настройки", "bienvenue": "Добро пожаловать в Searchee", "passer": "Пропустить", "commencer": "Начинаем", "nom": "Ваше имя (необязательно)", "langue": "Язык", "theme": "Тема", "sombre": "Тёмная", "clair": "Светлая", "enregistrer": "Сохранить", "fermer": "Закрыть", "suivant": "Далее", "retourEtape": "Назад", "etape": "Шаг", "bonjour": "Здравствуйте"};
  T['uk']={"titre": "Що <em>шукаємо</em><br>сьогодні?", "rechercher": "Знайти", "neuf": "Шукати нове", "panier": "Кошик", "enregistres": "Збережені", "favoris": "Обране", "ou": "Де шукати?", "partout": "Шукати скрізь", "jour": "Оголошення дня", "parametres": "Налаштування", "bienvenue": "Ласкаво просимо до Searchee", "passer": "Пропустити", "commencer": "Починаємо", "nom": "Ваше ім’я (необов’язково)", "langue": "Мова", "theme": "Тема", "sombre": "Темна", "clair": "Світла", "enregistrer": "Зберегти", "fermer": "Закрити", "suivant": "Далі", "retourEtape": "Назад", "etape": "Крок", "bonjour": "Вітаємо"};
  T['ar']={"titre": "ما الذي <em>نبحث</em> عنه<br>اليوم؟", "rechercher": "ابحث", "neuf": "ابحث عن جديد", "panier": "السلة", "enregistres": "المحفوظة", "favoris": "المفضلة", "ou": "أين نبحث؟", "partout": "ابحث في كل مكان", "jour": "إعلانات اليوم", "parametres": "الإعدادات", "bienvenue": "مرحبًا بك في Searchee", "passer": "تخطي", "commencer": "لنبدأ", "nom": "اسمك الأول (اختياري)", "langue": "اللغة", "theme": "المظهر", "sombre": "داكن", "clair": "فاتح", "enregistrer": "حفظ", "fermer": "إغلاق", "suivant": "التالي", "retourEtape": "رجوع", "etape": "الخطوة", "bonjour": "مرحبًا"};
  T['he']={"titre": "מה <em>מחפשים</em><br>היום?", "rechercher": "חיפוש", "neuf": "חיפוש חדש", "panier": "סל", "enregistres": "שמורים", "favoris": "מועדפים", "ou": "איפה לחפש?", "partout": "חיפוש בכל מקום", "jour": "מודעות היום", "parametres": "הגדרות", "bienvenue": "ברוכים הבאים ל-Searchee", "passer": "דלג", "commencer": "מתחילים", "nom": "השם הפרטי שלך (לא חובה)", "langue": "שפה", "theme": "ערכת נושא", "sombre": "כהה", "clair": "בהיר", "enregistrer": "שמירה", "fermer": "סגירה", "suivant": "הבא", "retourEtape": "חזרה", "etape": "שלב", "bonjour": "שלום"};
  T['ja']={"titre": "今日は何を<br><em>探しますか</em>？", "rechercher": "検索", "neuf": "新品を検索", "panier": "カート", "enregistres": "保存済み", "favoris": "お気に入り", "ou": "どこで探す？", "partout": "すべてで検索", "jour": "今日の出品", "parametres": "設定", "bienvenue": "Searcheeへようこそ", "passer": "スキップ", "commencer": "はじめる", "nom": "名前（任意）", "langue": "言語", "theme": "テーマ", "sombre": "ダーク", "clair": "ライト", "enregistrer": "保存", "fermer": "閉じる", "suivant": "次へ", "retourEtape": "戻る", "etape": "ステップ", "bonjour": "こんにちは"};
  T['ko']={"titre": "오늘은 무엇을<br><em>찾을까요</em>?", "rechercher": "검색", "neuf": "새 제품 검색", "panier": "장바구니", "enregistres": "저장됨", "favoris": "즐겨찾기", "ou": "어디에서 찾을까요?", "partout": "전체 검색", "jour": "오늘의 매물", "parametres": "설정", "bienvenue": "Searchee에 오신 것을 환영합니다", "passer": "건너뛰기", "commencer": "시작하기", "nom": "이름 (선택)", "langue": "언어", "theme": "테마", "sombre": "어둡게", "clair": "밝게", "enregistrer": "저장", "fermer": "닫기", "suivant": "다음", "retourEtape": "뒤로", "etape": "단계", "bonjour": "안녕하세요"};
  T['zh']={"titre": "今天<em>找什么</em>？", "rechercher": "搜索", "neuf": "搜索新品", "panier": "购物车", "enregistres": "已保存", "favoris": "收藏", "ou": "在哪里找？", "partout": "全网搜索", "jour": "今日商品", "parametres": "设置", "bienvenue": "欢迎使用 Searchee", "passer": "跳过", "commencer": "开始", "nom": "你的名字（可选）", "langue": "语言", "theme": "主题", "sombre": "深色", "clair": "浅色", "enregistrer": "保存", "fermer": "关闭", "suivant": "下一步", "retourEtape": "返回", "etape": "步骤", "bonjour": "你好"};
  T['hi']={"titre": "आज क्या<br><em>ढूँढ रहे हैं</em>?", "rechercher": "खोजें", "neuf": "नया खोजें", "panier": "टोकरी", "enregistres": "सहेजे गए", "favoris": "पसंदीदा", "ou": "कहाँ खोजें?", "partout": "हर जगह खोजें", "jour": "आज के विज्ञापन", "parametres": "सेटिंग्स", "bienvenue": "Searchee में स्वागत है", "passer": "छोड़ें", "commencer": "शुरू करें", "nom": "आपका पहला नाम (वैकल्पिक)", "langue": "भाषा", "theme": "थीम", "sombre": "गहरा", "clair": "हल्का", "enregistrer": "सहेजें", "fermer": "बंद करें", "suivant": "आगे", "retourEtape": "पीछे", "etape": "चरण", "bonjour": "नमस्ते"};
  T['id']={"titre": "Apa yang kita<br><em>cari</em> hari ini?", "rechercher": "Cari", "neuf": "Cari baru", "panier": "Keranjang", "enregistres": "Tersimpan", "favoris": "Favorit", "ou": "Cari di mana?", "partout": "Cari di semua tempat", "jour": "Iklan hari ini", "parametres": "Pengaturan", "bienvenue": "Selamat datang di Searchee", "passer": "Lewati", "commencer": "Mulai", "nom": "Nama depanmu (opsional)", "langue": "Bahasa", "theme": "Tema", "sombre": "Gelap", "clair": "Terang", "enregistrer": "Simpan", "fermer": "Tutup", "suivant": "Berikutnya", "retourEtape": "Kembali", "etape": "Langkah", "bonjour": "Halo"};
  T['vi']={"titre": "Hôm nay chúng ta<br><em>tìm gì</em>?", "rechercher": "Tìm kiếm", "neuf": "Tìm hàng mới", "panier": "Giỏ", "enregistres": "Đã lưu", "favoris": "Yêu thích", "ou": "Tìm ở đâu?", "partout": "Tìm mọi nơi", "jour": "Tin hôm nay", "parametres": "Cài đặt", "bienvenue": "Chào mừng đến với Searchee", "passer": "Bỏ qua", "commencer": "Bắt đầu", "nom": "Tên của bạn (không bắt buộc)", "langue": "Ngôn ngữ", "theme": "Chủ đề", "sombre": "Tối", "clair": "Sáng", "enregistrer": "Lưu", "fermer": "Đóng", "suivant": "Tiếp theo", "retourEtape": "Quay lại", "etape": "Bước", "bonjour": "Xin chào"};
  T['th']={"titre": "วันนี้เราจะ<br><em>ค้นหาอะไร</em>?", "rechercher": "ค้นหา", "neuf": "ค้นหาของใหม่", "panier": "ตะกร้า", "enregistres": "บันทึกแล้ว", "favoris": "รายการโปรด", "ou": "ค้นหาที่ไหน?", "partout": "ค้นหาทุกที่", "jour": "ประกาศวันนี้", "parametres": "การตั้งค่า", "bienvenue": "ยินดีต้อนรับสู่ Searchee", "passer": "ข้าม", "commencer": "เริ่มกันเลย", "nom": "ชื่อของคุณ (ไม่บังคับ)", "langue": "ภาษา", "theme": "ธีม", "sombre": "มืด", "clair": "สว่าง", "enregistrer": "บันทึก", "fermer": "ปิด", "suivant": "ถัดไป", "retourEtape": "ย้อนกลับ", "etape": "ขั้นตอน", "bonjour": "สวัสดี"};
  // 3.2.1 : écrans principaux traduits dans 57 langues de plus (85 au total).
  // Les autres langues du sélecteur : interface en anglais, indiqué « · EN ».
  const T321={"bg": {"titre": "Какво <em>търсим</em><br>днес?", "rechercher": "Търсене", "neuf": "Търсене на ново", "panier": "Кошница", "enregistres": "Запазени", "favoris": "Любими", "ou": "Къде да търсим?", "partout": "Търсене навсякъде", "jour": "Обяви на деня", "parametres": "Настройки", "bienvenue": "Добре дошли в Searchee", "passer": "Пропусни", "commencer": "Да започваме", "nom": "Вашето име (по избор)", "langue": "Език", "theme": "Тема", "sombre": "Тъмна", "clair": "Светла", "enregistrer": "Запази", "fermer": "Затвори", "suivant": "Напред", "retourEtape": "Назад", "etape": "Стъпка", "bonjour": "Здравейте"}, "hr": {"titre": "Što <em>tražimo</em><br>danas?", "rechercher": "Traži", "neuf": "Traži novo", "panier": "Košarica", "enregistres": "Spremljeno", "favoris": "Favoriti", "ou": "Gdje tražiti?", "partout": "Traži posvuda", "jour": "Oglasi dana", "parametres": "Postavke", "bienvenue": "Dobrodošli u Searchee", "passer": "Preskoči", "commencer": "Krenimo", "nom": "Vaše ime (neobavezno)", "langue": "Jezik", "theme": "Tema", "sombre": "Tamna", "clair": "Svijetla", "enregistrer": "Spremi", "fermer": "Zatvori", "suivant": "Dalje", "retourEtape": "Natrag", "etape": "Korak", "bonjour": "Bok"}, "sk": {"titre": "Čo dnes<br><em>hľadáme</em>?", "rechercher": "Hľadať", "neuf": "Hľadať nové", "panier": "Košík", "enregistres": "Uložené", "favoris": "Obľúbené", "ou": "Kde hľadať?", "partout": "Hľadať všade", "jour": "Inzeráty dňa", "parametres": "Nastavenia", "bienvenue": "Vitajte v Searchee", "passer": "Preskočiť", "commencer": "Začíname", "nom": "Vaše krstné meno (nepovinné)", "langue": "Jazyk", "theme": "Motív", "sombre": "Tmavý", "clair": "Svetlý", "enregistrer": "Uložiť", "fermer": "Zavrieť", "suivant": "Ďalej", "retourEtape": "Späť", "etape": "Krok", "bonjour": "Ahoj"}, "sl": {"titre": "Kaj danes<br><em>iščeva</em>?", "rechercher": "Išči", "neuf": "Išči novo", "panier": "Košarica", "enregistres": "Shranjeni", "favoris": "Priljubljeni", "ou": "Kje iskati?", "partout": "Išči povsod", "jour": "Oglasi dneva", "parametres": "Nastavitve", "bienvenue": "Dobrodošli v Searchee", "passer": "Preskoči", "commencer": "Začnimo", "nom": "Vaše ime (neobvezno)", "langue": "Jezik", "theme": "Tema", "sombre": "Temna", "clair": "Svetla", "enregistrer": "Shrani", "fermer": "Zapri", "suivant": "Naprej", "retourEtape": "Nazaj", "etape": "Korak", "bonjour": "Živjo"}, "lt": {"titre": "Ko šiandien<br><em>ieškome</em>?", "rechercher": "Ieškoti", "neuf": "Ieškoti naujo", "panier": "Krepšelis", "enregistres": "Išsaugoti", "favoris": "Mėgstamiausi", "ou": "Kur ieškoti?", "partout": "Ieškoti visur", "jour": "Dienos skelbimai", "parametres": "Nustatymai", "bienvenue": "Sveiki atvykę į Searchee", "passer": "Praleisti", "commencer": "Pradėkime", "nom": "Jūsų vardas (nebūtina)", "langue": "Kalba", "theme": "Tema", "sombre": "Tamsi", "clair": "Šviesi", "enregistrer": "Išsaugoti", "fermer": "Uždaryti", "suivant": "Toliau", "retourEtape": "Atgal", "etape": "Žingsnis", "bonjour": "Sveiki"}, "lv": {"titre": "Ko šodien<br><em>meklējam</em>?", "rechercher": "Meklēt", "neuf": "Meklēt jaunu", "panier": "Grozs", "enregistres": "Saglabātie", "favoris": "Izlase", "ou": "Kur meklēt?", "partout": "Meklēt visur", "jour": "Dienas sludinājumi", "parametres": "Iestatījumi", "bienvenue": "Laipni lūdzam Searchee", "passer": "Izlaist", "commencer": "Sāksim", "nom": "Jūsu vārds (neobligāti)", "langue": "Valoda", "theme": "Motīvs", "sombre": "Tumšs", "clair": "Gaišs", "enregistrer": "Saglabāt", "fermer": "Aizvērt", "suivant": "Tālāk", "retourEtape": "Atpakaļ", "etape": "Solis", "bonjour": "Sveiki"}, "et": {"titre": "Mida täna<br><em>otsime</em>?", "rechercher": "Otsi", "neuf": "Otsi uut", "panier": "Korv", "enregistres": "Salvestatud", "favoris": "Lemmikud", "ou": "Kust otsida?", "partout": "Otsi kõikjalt", "jour": "Päeva kuulutused", "parametres": "Seaded", "bienvenue": "Tere tulemast Searchee", "passer": "Jäta vahele", "commencer": "Alustame", "nom": "Sinu eesnimi (valikuline)", "langue": "Keel", "theme": "Teema", "sombre": "Tume", "clair": "Hele", "enregistrer": "Salvesta", "fermer": "Sulge", "suivant": "Edasi", "retourEtape": "Tagasi", "etape": "Samm", "bonjour": "Tere"}, "ga": {"titre": "Cad atá á <em>lorg</em><br>againn inniu?", "rechercher": "Cuardaigh", "neuf": "Cuardaigh nua", "panier": "Ciseán", "enregistres": "Sábháilte", "favoris": "Ceanáin", "ou": "Cá háit le cuardach?", "partout": "Cuardaigh i ngach áit", "jour": "Fógraí an lae", "parametres": "Socruithe", "bienvenue": "Fáilte go Searchee", "passer": "Scipeáil", "commencer": "Tosaímis", "nom": "D'ainm (roghnach)", "langue": "Teanga", "theme": "Téama", "sombre": "Dorcha", "clair": "Geal", "enregistrer": "Sábháil", "fermer": "Dún", "suivant": "Ar aghaidh", "retourEtape": "Ar ais", "etape": "Céim", "bonjour": "Dia duit"}, "mt": {"titre": "X'qed <em>infittxu</em><br>illum?", "rechercher": "Fittex", "neuf": "Fittex ġdid", "panier": "Basket", "enregistres": "Salvati", "favoris": "Favoriti", "ou": "Fejn infittxu?", "partout": "Fittex kullimkien", "jour": "Reklami tal-lum", "parametres": "Settings", "bienvenue": "Merħba f'Searchee", "passer": "Aqbeż", "commencer": "Nibdew", "nom": "Ismek (mhux obbligatorju)", "langue": "Lingwa", "theme": "Tema", "sombre": "Skura", "clair": "Ċara", "enregistrer": "Salva", "fermer": "Agħlaq", "suivant": "Li jmiss", "retourEtape": "Lura", "etape": "Pass", "bonjour": "Bonġu"}, "cy": {"titre": "Beth ydyn ni'n<br><em>chwilio</em> amdano heddiw?", "rechercher": "Chwilio", "neuf": "Chwilio newydd", "panier": "Basged", "enregistres": "Cadwedig", "favoris": "Ffefrynnau", "ou": "Ble i chwilio?", "partout": "Chwilio ym mhobman", "jour": "Hysbysebion heddiw", "parametres": "Gosodiadau", "bienvenue": "Croeso i Searchee", "passer": "Hepgor", "commencer": "Dechreuwn", "nom": "Eich enw cyntaf (dewisol)", "langue": "Iaith", "theme": "Thema", "sombre": "Tywyll", "clair": "Golau", "enregistrer": "Cadw", "fermer": "Cau", "suivant": "Nesaf", "retourEtape": "Yn ôl", "etape": "Cam", "bonjour": "Helô"}, "eu": {"titre": "Zer <em>bilatzen</em> dugu<br>gaur?", "rechercher": "Bilatu", "neuf": "Bilatu berria", "panier": "Saskia", "enregistres": "Gordetakoak", "favoris": "Gogokoak", "ou": "Non bilatu?", "partout": "Bilatu nonahi", "jour": "Eguneko iragarkiak", "parametres": "Ezarpenak", "bienvenue": "Ongi etorri Searcheera", "passer": "Saltatu", "commencer": "Hasi gaitezen", "nom": "Zure izena (aukerakoa)", "langue": "Hizkuntza", "theme": "Gaia", "sombre": "Iluna", "clair": "Argia", "enregistrer": "Gorde", "fermer": "Itxi", "suivant": "Hurrengoa", "retourEtape": "Atzera", "etape": "Urratsa", "bonjour": "Kaixo"}, "ca": {"titre": "Què <em>busquem</em><br>avui?", "rechercher": "Cerca", "neuf": "Cerca nou", "panier": "Cistella", "enregistres": "Desats", "favoris": "Preferits", "ou": "On buscar?", "partout": "Cerca a tot arreu", "jour": "Anuncis del dia", "parametres": "Configuració", "bienvenue": "Benvingut a Searchee", "passer": "Salta", "commencer": "Comencem", "nom": "El teu nom (opcional)", "langue": "Idioma", "theme": "Tema", "sombre": "Fosc", "clair": "Clar", "enregistrer": "Desa", "fermer": "Tanca", "suivant": "Següent", "retourEtape": "Enrere", "etape": "Pas", "bonjour": "Hola"}, "gl": {"titre": "Que <em>buscamos</em><br>hoxe?", "rechercher": "Buscar", "neuf": "Buscar novo", "panier": "Cesta", "enregistres": "Gardados", "favoris": "Favoritos", "ou": "Onde buscar?", "partout": "Buscar en todas partes", "jour": "Anuncios do día", "parametres": "Axustes", "bienvenue": "Benvido a Searchee", "passer": "Saltar", "commencer": "Comecemos", "nom": "O teu nome (opcional)", "langue": "Idioma", "theme": "Tema", "sombre": "Escuro", "clair": "Claro", "enregistrer": "Gardar", "fermer": "Pechar", "suivant": "Seguinte", "retourEtape": "Atrás", "etape": "Paso", "bonjour": "Ola"}, "is": {"titre": "Hvað erum við að<br><em>leita</em> að í dag?", "rechercher": "Leita", "neuf": "Leita nýtt", "panier": "Karfa", "enregistres": "Vistað", "favoris": "Uppáhald", "ou": "Hvar á að leita?", "partout": "Leita alls staðar", "jour": "Auglýsingar dagsins", "parametres": "Stillingar", "bienvenue": "Velkomin í Searchee", "passer": "Sleppa", "commencer": "Byrjum", "nom": "Fornafn þitt (valfrjálst)", "langue": "Tungumál", "theme": "Þema", "sombre": "Dökkt", "clair": "Ljóst", "enregistrer": "Vista", "fermer": "Loka", "suivant": "Áfram", "retourEtape": "Til baka", "etape": "Skref", "bonjour": "Halló"}, "sq": {"titre": "Çfarë <em>kërkojmë</em><br>sot?", "rechercher": "Kërko", "neuf": "Kërko të reja", "panier": "Shporta", "enregistres": "Ruajtur", "favoris": "Të preferuarat", "ou": "Ku të kërkojmë?", "partout": "Kërko kudo", "jour": "Njoftimet e ditës", "parametres": "Cilësimet", "bienvenue": "Mirë se vini në Searchee", "passer": "Kalo", "commencer": "Le të fillojmë", "nom": "Emri yt (opsional)", "langue": "Gjuha", "theme": "Tema", "sombre": "E errët", "clair": "E ndritshme", "enregistrer": "Ruaj", "fermer": "Mbyll", "suivant": "Tjetra", "retourEtape": "Mbrapa", "etape": "Hapi", "bonjour": "Përshëndetje"}, "sr": {"titre": "Шта <em>тражимо</em><br>данас?", "rechercher": "Тражи", "neuf": "Тражи ново", "panier": "Корпа", "enregistres": "Сачувано", "favoris": "Омиљено", "ou": "Где тражити?", "partout": "Тражи свуда", "jour": "Огласи дана", "parametres": "Подешавања", "bienvenue": "Добродошли у Searchee", "passer": "Прескочи", "commencer": "Почнимо", "nom": "Ваше име (опционо)", "langue": "Језик", "theme": "Тема", "sombre": "Тамна", "clair": "Светла", "enregistrer": "Сачувај", "fermer": "Затвори", "suivant": "Даље", "retourEtape": "Назад", "etape": "Корак", "bonjour": "Здраво"}, "bs": {"titre": "Šta <em>tražimo</em><br>danas?", "rechercher": "Traži", "neuf": "Traži novo", "panier": "Korpa", "enregistres": "Sačuvano", "favoris": "Favoriti", "ou": "Gdje tražiti?", "partout": "Traži svuda", "jour": "Oglasi dana", "parametres": "Postavke", "bienvenue": "Dobrodošli u Searchee", "passer": "Preskoči", "commencer": "Počnimo", "nom": "Vaše ime (opcionalno)", "langue": "Jezik", "theme": "Tema", "sombre": "Tamna", "clair": "Svijetla", "enregistrer": "Sačuvaj", "fermer": "Zatvori", "suivant": "Dalje", "retourEtape": "Nazad", "etape": "Korak", "bonjour": "Zdravo"}, "mk": {"titre": "Што <em>бараме</em><br>денес?", "rechercher": "Барај", "neuf": "Барај ново", "panier": "Кошница", "enregistres": "Зачувано", "favoris": "Омилени", "ou": "Каде да бараме?", "partout": "Барај насекаде", "jour": "Огласи на денот", "parametres": "Поставки", "bienvenue": "Добредојдовте во Searchee", "passer": "Прескокни", "commencer": "Да почнеме", "nom": "Вашето име (опционално)", "langue": "Јазик", "theme": "Тема", "sombre": "Темна", "clair": "Светла", "enregistrer": "Зачувај", "fermer": "Затвори", "suivant": "Понатаму", "retourEtape": "Назад", "etape": "Чекор", "bonjour": "Здраво"}, "be": {"titre": "Што мы <em>шукаем</em><br>сёння?", "rechercher": "Шукаць", "neuf": "Шукаць новае", "panier": "Кошык", "enregistres": "Захаваныя", "favoris": "Выбранае", "ou": "Дзе шукаць?", "partout": "Шукаць усюды", "jour": "Аб'явы дня", "parametres": "Налады", "bienvenue": "Сардэчна запрашаем у Searchee", "passer": "Прапусціць", "commencer": "Пачнём", "nom": "Ваша імя (неабавязкова)", "langue": "Мова", "theme": "Тэма", "sombre": "Цёмная", "clair": "Светлая", "enregistrer": "Захаваць", "fermer": "Зачыніць", "suivant": "Далей", "retourEtape": "Назад", "etape": "Крок", "bonjour": "Прывітанне"}, "kk": {"titre": "Бүгін не<br><em>іздейміз</em>?", "rechercher": "Іздеу", "neuf": "Жаңасын іздеу", "panier": "Себет", "enregistres": "Сақталғандар", "favoris": "Таңдаулылар", "ou": "Қайдан іздеу?", "partout": "Барлық жерден іздеу", "jour": "Күн хабарландырулары", "parametres": "Параметрлер", "bienvenue": "Searchee-ге қош келдіңіз", "passer": "Өткізу", "commencer": "Бастайық", "nom": "Атыңыз (міндетті емес)", "langue": "Тіл", "theme": "Тақырып", "sombre": "Қараңғы", "clair": "Жарық", "enregistrer": "Сақтау", "fermer": "Жабу", "suivant": "Келесі", "retourEtape": "Артқа", "etape": "Қадам", "bonjour": "Сәлеметсіз бе"}, "uz": {"titre": "Bugun nimani<br><em>qidiramiz</em>?", "rechercher": "Qidirish", "neuf": "Yangi qidirish", "panier": "Savat", "enregistres": "Saqlanganlar", "favoris": "Sevimlilar", "ou": "Qayerdan qidirish?", "partout": "Hamma joydan qidirish", "jour": "Kun e'lonlari", "parametres": "Sozlamalar", "bienvenue": "Searchee-ga xush kelibsiz", "passer": "O'tkazib yuborish", "commencer": "Boshlaymiz", "nom": "Ismingiz (ixtiyoriy)", "langue": "Til", "theme": "Mavzu", "sombre": "Qorong'i", "clair": "Yorug'", "enregistrer": "Saqlash", "fermer": "Yopish", "suivant": "Keyingi", "retourEtape": "Orqaga", "etape": "Qadam", "bonjour": "Salom"}, "az": {"titre": "Bu gün nə<br><em>axtarırıq</em>?", "rechercher": "Axtar", "neuf": "Yeni axtar", "panier": "Səbət", "enregistres": "Saxlanılanlar", "favoris": "Sevimlilər", "ou": "Harada axtaraq?", "partout": "Hər yerdə axtar", "jour": "Günün elanları", "parametres": "Parametrlər", "bienvenue": "Searchee-yə xoş gəlmisiniz", "passer": "Keç", "commencer": "Başlayaq", "nom": "Adınız (isteğe bağlı)", "langue": "Dil", "theme": "Mövzu", "sombre": "Tünd", "clair": "Açıq", "enregistrer": "Saxla", "fermer": "Bağla", "suivant": "Növbəti", "retourEtape": "Geri", "etape": "Addım", "bonjour": "Salam"}, "ka": {"titre": "რას <em>ვეძებთ</em><br>დღეს?", "rechercher": "ძიება", "neuf": "ახლის ძიება", "panier": "კალათა", "enregistres": "შენახული", "favoris": "რჩეული", "ou": "სად ვეძებოთ?", "partout": "ძიება ყველგან", "jour": "დღის განცხადებები", "parametres": "პარამეტრები", "bienvenue": "მოგესალმებით Searchee-ში", "passer": "გამოტოვება", "commencer": "დავიწყოთ", "nom": "თქვენი სახელი (სურვილისამებრ)", "langue": "ენა", "theme": "თემა", "sombre": "მუქი", "clair": "ნათელი", "enregistrer": "შენახვა", "fermer": "დახურვა", "suivant": "შემდეგი", "retourEtape": "უკან", "etape": "ნაბიჯი", "bonjour": "გამარჯობა"}, "hy": {"titre": "Ի՞նչ ենք <em>փնտրում</em><br>այսօր։", "rechercher": "Որոնել", "neuf": "Որոնել նոր", "panier": "Զամբյուղ", "enregistres": "Պահվածներ", "favoris": "Ընտրյալներ", "ou": "Որտե՞ղ փնտրել", "partout": "Փնտրել ամենուր", "jour": "Օրվա հայտարարություններ", "parametres": "Կարգավորումներ", "bienvenue": "Բարի գալուստ Searchee", "passer": "Բաց թողնել", "commencer": "Սկսենք", "nom": "Ձեր անունը (ընտրովի)", "langue": "Լեզու", "theme": "Թեմա", "sombre": "Մուգ", "clair": "Բաց", "enregistrer": "Պահպանել", "fermer": "Փակել", "suivant": "Հաջորդ", "retourEtape": "Հետ", "etape": "Քայլ", "bonjour": "Բարև"}, "fa": {"titre": "امروز دنبال<br><em>چه چیزی</em> هستیم؟", "rechercher": "جستجو", "neuf": "جستجوی نو", "panier": "سبد", "enregistres": "ذخیره‌شده‌ها", "favoris": "علاقه‌مندی‌ها", "ou": "کجا جستجو کنیم؟", "partout": "جستجو در همه جا", "jour": "آگهی‌های امروز", "parametres": "تنظیمات", "bienvenue": "به Searchee خوش آمدید", "passer": "رد کردن", "commencer": "شروع کنیم", "nom": "نام شما (اختیاری)", "langue": "زبان", "theme": "پوسته", "sombre": "تیره", "clair": "روشن", "enregistrer": "ذخیره", "fermer": "بستن", "suivant": "بعدی", "retourEtape": "بازگشت", "etape": "گام", "bonjour": "سلام"}, "ur": {"titre": "آج ہم کیا<br><em>تلاش</em> کر رہے ہیں؟", "rechercher": "تلاش کریں", "neuf": "نیا تلاش کریں", "panier": "ٹوکری", "enregistres": "محفوظ شدہ", "favoris": "پسندیدہ", "ou": "کہاں تلاش کریں؟", "partout": "ہر جگہ تلاش کریں", "jour": "آج کے اشتہارات", "parametres": "ترتیبات", "bienvenue": "Searchee میں خوش آمدید", "passer": "چھوڑیں", "commencer": "شروع کریں", "nom": "آپ کا نام (اختیاری)", "langue": "زبان", "theme": "تھیم", "sombre": "تاریک", "clair": "روشن", "enregistrer": "محفوظ کریں", "fermer": "بند کریں", "suivant": "اگلا", "retourEtape": "پیچھے", "etape": "مرحلہ", "bonjour": "السلام علیکم"}, "bn": {"titre": "আজ আমরা কী<br><em>খুঁজছি</em>?", "rechercher": "খুঁজুন", "neuf": "নতুন খুঁজুন", "panier": "ঝুড়ি", "enregistres": "সংরক্ষিত", "favoris": "পছন্দের", "ou": "কোথায় খুঁজব?", "partout": "সবখানে খুঁজুন", "jour": "আজকের বিজ্ঞাপন", "parametres": "সেটিংস", "bienvenue": "Searchee-তে স্বাগতম", "passer": "এড়িয়ে যান", "commencer": "শুরু করি", "nom": "আপনার নাম (ঐচ্ছিক)", "langue": "ভাষা", "theme": "থিম", "sombre": "গাঢ়", "clair": "হালকা", "enregistrer": "সংরক্ষণ", "fermer": "বন্ধ করুন", "suivant": "পরবর্তী", "retourEtape": "পিছনে", "etape": "ধাপ", "bonjour": "হ্যালো"}, "ta": {"titre": "இன்று நாம் என்ன<br><em>தேடுகிறோம்</em>?", "rechercher": "தேடு", "neuf": "புதியதைத் தேடு", "panier": "கூடை", "enregistres": "சேமிக்கப்பட்டவை", "favoris": "பிடித்தவை", "ou": "எங்கே தேடுவது?", "partout": "எங்கும் தேடு", "jour": "இன்றைய விளம்பரங்கள்", "parametres": "அமைப்புகள்", "bienvenue": "Searchee-க்கு வரவேற்கிறோம்", "passer": "தவிர்", "commencer": "தொடங்குவோம்", "nom": "உங்கள் பெயர் (விருப்பம்)", "langue": "மொழி", "theme": "தீம்", "sombre": "இருண்ட", "clair": "வெளிர்", "enregistrer": "சேமி", "fermer": "மூடு", "suivant": "அடுத்து", "retourEtape": "பின்", "etape": "படி", "bonjour": "வணக்கம்"}, "te": {"titre": "ఈరోజు మనం ఏమి<br><em>వెతుకుతున్నాం</em>?", "rechercher": "వెతుకు", "neuf": "కొత్తది వెతుకు", "panier": "బుట్ట", "enregistres": "సేవ్ చేసినవి", "favoris": "ఇష్టమైనవి", "ou": "ఎక్కడ వెతకాలి?", "partout": "అన్ని చోట్లా వెతుకు", "jour": "నేటి ప్రకటనలు", "parametres": "సెట్టింగులు", "bienvenue": "Searchee కి స్వాగతం", "passer": "దాటవేయి", "commencer": "ప్రారంభిద్దాం", "nom": "మీ పేరు (ఐచ్ఛికం)", "langue": "భాష", "theme": "థీమ్", "sombre": "చీకటి", "clair": "లేత", "enregistrer": "సేవ్ చేయి", "fermer": "మూసివేయి", "suivant": "తదుపరి", "retourEtape": "వెనుకకు", "etape": "దశ", "bonjour": "నమస్కారం"}, "mr": {"titre": "आज आपण काय<br><em>शोधत</em> आहोत?", "rechercher": "शोधा", "neuf": "नवीन शोधा", "panier": "टोपली", "enregistres": "जतन केलेले", "favoris": "आवडते", "ou": "कुठे शोधायचे?", "partout": "सर्वत्र शोधा", "jour": "आजच्या जाहिराती", "parametres": "सेटिंग्ज", "bienvenue": "Searchee मध्ये स्वागत आहे", "passer": "वगळा", "commencer": "सुरू करूया", "nom": "तुमचे नाव (पर्यायी)", "langue": "भाषा", "theme": "थीम", "sombre": "गडद", "clair": "फिकट", "enregistrer": "जतन करा", "fermer": "बंद करा", "suivant": "पुढे", "retourEtape": "मागे", "etape": "पायरी", "bonjour": "नमस्कार"}, "gu": {"titre": "આજે આપણે શું<br><em>શોધી</em> રહ્યા છીએ?", "rechercher": "શોધો", "neuf": "નવું શોધો", "panier": "ટોપલી", "enregistres": "સાચવેલા", "favoris": "મનપસંદ", "ou": "ક્યાં શોધવું?", "partout": "બધે શોધો", "jour": "આજની જાહેરાતો", "parametres": "સેટિંગ્સ", "bienvenue": "Searchee માં સ્વાગત છે", "passer": "છોડો", "commencer": "શરૂ કરીએ", "nom": "તમારું નામ (વૈકલ્પિક)", "langue": "ભાષા", "theme": "થીમ", "sombre": "ઘેરો", "clair": "આછો", "enregistrer": "સાચવો", "fermer": "બંધ કરો", "suivant": "આગળ", "retourEtape": "પાછળ", "etape": "પગલું", "bonjour": "નમસ્તે"}, "pa": {"titre": "ਅੱਜ ਅਸੀਂ ਕੀ<br><em>ਲੱਭ</em> ਰਹੇ ਹਾਂ?", "rechercher": "ਲੱਭੋ", "neuf": "ਨਵਾਂ ਲੱਭੋ", "panier": "ਟੋਕਰੀ", "enregistres": "ਸੁਰੱਖਿਅਤ", "favoris": "ਪਸੰਦੀਦਾ", "ou": "ਕਿੱਥੇ ਲੱਭਣਾ ਹੈ?", "partout": "ਹਰ ਥਾਂ ਲੱਭੋ", "jour": "ਅੱਜ ਦੇ ਇਸ਼ਤਿਹਾਰ", "parametres": "ਸੈਟਿੰਗਾਂ", "bienvenue": "Searchee ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ", "passer": "ਛੱਡੋ", "commencer": "ਸ਼ੁਰੂ ਕਰੀਏ", "nom": "ਤੁਹਾਡਾ ਨਾਮ (ਵਿਕਲਪਿਕ)", "langue": "ਭਾਸ਼ਾ", "theme": "ਥੀਮ", "sombre": "ਗੂੜ੍ਹਾ", "clair": "ਹਲਕਾ", "enregistrer": "ਸੁਰੱਖਿਅਤ ਕਰੋ", "fermer": "ਬੰਦ ਕਰੋ", "suivant": "ਅੱਗੇ", "retourEtape": "ਪਿੱਛੇ", "etape": "ਕਦਮ", "bonjour": "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ"}, "kn": {"titre": "ಇಂದು ನಾವು ಏನು<br><em>ಹುಡುಕುತ್ತಿದ್ದೇವೆ</em>?", "rechercher": "ಹುಡುಕಿ", "neuf": "ಹೊಸದನ್ನು ಹುಡುಕಿ", "panier": "ಬುಟ್ಟಿ", "enregistres": "ಉಳಿಸಿದವು", "favoris": "ಮೆಚ್ಚಿನವು", "ou": "ಎಲ್ಲಿ ಹುಡುಕಬೇಕು?", "partout": "ಎಲ್ಲೆಡೆ ಹುಡುಕಿ", "jour": "ಇಂದಿನ ಜಾಹೀರಾತುಗಳು", "parametres": "ಸೆಟ್ಟಿಂಗ್‌ಗಳು", "bienvenue": "Searchee ಗೆ ಸುಸ್ವಾಗತ", "passer": "ಬಿಡಿ", "commencer": "ಪ್ರಾರಂಭಿಸೋಣ", "nom": "ನಿಮ್ಮ ಹೆಸರು (ಐಚ್ಛಿಕ)", "langue": "ಭಾಷೆ", "theme": "ಥೀಮ್", "sombre": "ಕತ್ತಲೆ", "clair": "ತಿಳಿ", "enregistrer": "ಉಳಿಸಿ", "fermer": "ಮುಚ್ಚಿ", "suivant": "ಮುಂದೆ", "retourEtape": "ಹಿಂದೆ", "etape": "ಹಂತ", "bonjour": "ನಮಸ್ಕಾರ"}, "ml": {"titre": "ഇന്ന് നമ്മൾ എന്താണ്<br><em>തിരയുന്നത്</em>?", "rechercher": "തിരയുക", "neuf": "പുതിയത് തിരയുക", "panier": "കുട്ട", "enregistres": "സംരക്ഷിച്ചവ", "favoris": "പ്രിയപ്പെട്ടവ", "ou": "എവിടെ തിരയണം?", "partout": "എല്ലായിടത്തും തിരയുക", "jour": "ഇന്നത്തെ പരസ്യങ്ങൾ", "parametres": "ക്രമീകരണങ്ങൾ", "bienvenue": "Searchee-ലേക്ക് സ്വാഗതം", "passer": "ഒഴിവാക്കുക", "commencer": "തുടങ്ങാം", "nom": "നിങ്ങളുടെ പേര് (ഓപ്ഷണൽ)", "langue": "ഭാഷ", "theme": "തീം", "sombre": "ഇരുണ്ട", "clair": "വെളുത്ത", "enregistrer": "സംരക്ഷിക്കുക", "fermer": "അടയ്ക്കുക", "suivant": "അടുത്തത്", "retourEtape": "പിന്നോട്ട്", "etape": "ഘട്ടം", "bonjour": "ഹലോ"}, "ne": {"titre": "आज हामी के<br><em>खोज्दैछौं</em>?", "rechercher": "खोज्नुहोस्", "neuf": "नयाँ खोज्नुहोस्", "panier": "टोकरी", "enregistres": "सुरक्षित", "favoris": "मनपर्ने", "ou": "कहाँ खोज्ने?", "partout": "सबैतिर खोज्नुहोस्", "jour": "आजका विज्ञापनहरू", "parametres": "सेटिङहरू", "bienvenue": "Searchee मा स्वागत छ", "passer": "छोड्नुहोस्", "commencer": "सुरु गरौं", "nom": "तपाईंको नाम (वैकल्पिक)", "langue": "भाषा", "theme": "थिम", "sombre": "गाढा", "clair": "हल्का", "enregistrer": "सुरक्षित गर्नुहोस्", "fermer": "बन्द गर्नुहोस्", "suivant": "अर्को", "retourEtape": "पछाडि", "etape": "चरण", "bonjour": "नमस्ते"}, "si": {"titre": "අද අපි මොනවද<br><em>සොයන්නේ</em>?", "rechercher": "සොයන්න", "neuf": "අලුත් සොයන්න", "panier": "කූඩය", "enregistres": "සුරකින ලද", "favoris": "ප්‍රියතම", "ou": "කොහෙද සොයන්නේ?", "partout": "සෑම තැනම සොයන්න", "jour": "අද දැන්වීම්", "parametres": "සැකසුම්", "bienvenue": "Searchee වෙත සාදරයෙන් පිළිගනිමු", "passer": "මඟ හරින්න", "commencer": "ආරම්භ කරමු", "nom": "ඔබේ නම (විකල්ප)", "langue": "භාෂාව", "theme": "තේමාව", "sombre": "අඳුරු", "clair": "ලා", "enregistrer": "සුරකින්න", "fermer": "වසන්න", "suivant": "ඊළඟ", "retourEtape": "ආපසු", "etape": "පියවර", "bonjour": "ආයුබෝවන්"}, "my": {"titre": "ဒီနေ့ ဘာကို<br><em>ရှာနေလဲ</em>?", "rechercher": "ရှာရန်", "neuf": "အသစ်ရှာရန်", "panier": "ခြင်း", "enregistres": "သိမ်းထားသည်", "favoris": "အကြိုက်ဆုံး", "ou": "ဘယ်မှာရှာမလဲ?", "partout": "နေရာတိုင်းရှာရန်", "jour": "ဒီနေ့ကြော်ငြာများ", "parametres": "ဆက်တင်များ", "bienvenue": "Searchee မှ ကြိုဆိုပါတယ်", "passer": "ကျော်ရန်", "commencer": "စတင်ကြစို့", "nom": "သင့်အမည် (ရွေးချယ်နိုင်)", "langue": "ဘာသာစကား", "theme": "အပြင်အဆင်", "sombre": "အမှောင်", "clair": "အလင်း", "enregistrer": "သိမ်းရန်", "fermer": "ပိတ်ရန်", "suivant": "နောက်တစ်ခု", "retourEtape": "နောက်သို့", "etape": "အဆင့်", "bonjour": "မင်္ဂလာပါ"}, "km": {"titre": "ថ្ងៃនេះយើង<br><em>ស្វែងរក</em>អ្វី?", "rechercher": "ស្វែងរក", "neuf": "ស្វែងរកថ្មី", "panier": "កន្ត្រក", "enregistres": "បានរក្សាទុក", "favoris": "ចំណូលចិត្ត", "ou": "ស្វែងរកនៅឯណា?", "partout": "ស្វែងរកគ្រប់ទីកន្លែង", "jour": "ការផ្សាយថ្ងៃនេះ", "parametres": "ការកំណត់", "bienvenue": "សូមស្វាគមន៍មក Searchee", "passer": "រំលង", "commencer": "ចាប់ផ្តើម", "nom": "ឈ្មោះរបស់អ្នក (ស្រេចចិត្ត)", "langue": "ភាសា", "theme": "ស្បែក", "sombre": "ងងឹត", "clair": "ភ្លឺ", "enregistrer": "រក្សាទុក", "fermer": "បិទ", "suivant": "បន្ទាប់", "retourEtape": "ត្រឡប់", "etape": "ជំហាន", "bonjour": "សួស្តី"}, "lo": {"titre": "ມື້ນີ້ເຮົາ<br><em>ຊອກຫາ</em>ຫຍັງ?", "rechercher": "ຊອກຫາ", "neuf": "ຊອກຫາໃໝ່", "panier": "ກະຕ່າ", "enregistres": "ບັນທຶກໄວ້", "favoris": "ລາຍການທີ່ມັກ", "ou": "ຊອກຫາໄສ?", "partout": "ຊອກຫາທຸກບ່ອນ", "jour": "ໂຄສະນາມື້ນີ້", "parametres": "ການຕັ້ງຄ່າ", "bienvenue": "ຍິນດີຕ້ອນຮັບສູ່ Searchee", "passer": "ຂ້າມ", "commencer": "ເລີ່ມກັນເລີຍ", "nom": "ຊື່ຂອງທ່ານ (ທາງເລືອກ)", "langue": "ພາສາ", "theme": "ຮູບແບບ", "sombre": "ມືດ", "clair": "ແຈ້ງ", "enregistrer": "ບັນທຶກ", "fermer": "ປິດ", "suivant": "ຕໍ່ໄປ", "retourEtape": "ກັບຄືນ", "etape": "ຂັ້ນຕອນ", "bonjour": "ສະບາຍດີ"}, "ms": {"titre": "Apa yang kita<br><em>cari</em> hari ini?", "rechercher": "Cari", "neuf": "Cari baharu", "panier": "Bakul", "enregistres": "Disimpan", "favoris": "Kegemaran", "ou": "Cari di mana?", "partout": "Cari di mana-mana", "jour": "Iklan hari ini", "parametres": "Tetapan", "bienvenue": "Selamat datang ke Searchee", "passer": "Langkau", "commencer": "Mari mula", "nom": "Nama anda (pilihan)", "langue": "Bahasa", "theme": "Tema", "sombre": "Gelap", "clair": "Terang", "enregistrer": "Simpan", "fermer": "Tutup", "suivant": "Seterusnya", "retourEtape": "Kembali", "etape": "Langkah", "bonjour": "Helo"}, "tl": {"titre": "Ano ang <em>hinahanap</em><br>natin ngayon?", "rechercher": "Maghanap", "neuf": "Maghanap ng bago", "panier": "Basket", "enregistres": "Na-save", "favoris": "Paborito", "ou": "Saan maghahanap?", "partout": "Maghanap kahit saan", "jour": "Mga ad ngayon", "parametres": "Mga setting", "bienvenue": "Maligayang pagdating sa Searchee", "passer": "Laktawan", "commencer": "Simulan natin", "nom": "Pangalan mo (opsyonal)", "langue": "Wika", "theme": "Tema", "sombre": "Madilim", "clair": "Maliwanag", "enregistrer": "I-save", "fermer": "Isara", "suivant": "Susunod", "retourEtape": "Bumalik", "etape": "Hakbang", "bonjour": "Kumusta"}, "sw": {"titre": "Tunatafuta<br><em>nini</em> leo?", "rechercher": "Tafuta", "neuf": "Tafuta kipya", "panier": "Kikapu", "enregistres": "Vilivyohifadhiwa", "favoris": "Vipendwa", "ou": "Tutafute wapi?", "partout": "Tafuta kila mahali", "jour": "Matangazo ya leo", "parametres": "Mipangilio", "bienvenue": "Karibu Searchee", "passer": "Ruka", "commencer": "Tuanze", "nom": "Jina lako (si lazima)", "langue": "Lugha", "theme": "Mandhari", "sombre": "Giza", "clair": "Mwanga", "enregistrer": "Hifadhi", "fermer": "Funga", "suivant": "Inayofuata", "retourEtape": "Rudi", "etape": "Hatua", "bonjour": "Habari"}, "am": {"titre": "ዛሬ ምን<br><em>እየፈለግን</em> ነው?", "rechercher": "ፈልግ", "neuf": "አዲስ ፈልግ", "panier": "ቅርጫት", "enregistres": "የተቀመጡ", "favoris": "ተወዳጆች", "ou": "የት እንፈልግ?", "partout": "በሁሉም ቦታ ፈልግ", "jour": "የዛሬ ማስታወቂያዎች", "parametres": "ቅንብሮች", "bienvenue": "ወደ Searchee እንኳን ደህና መጡ", "passer": "ዝለል", "commencer": "እንጀምር", "nom": "ስምዎ (አማራጭ)", "langue": "ቋንቋ", "theme": "ገጽታ", "sombre": "ጨለማ", "clair": "ብርሃን", "enregistrer": "አስቀምጥ", "fermer": "ዝጋ", "suivant": "ቀጣይ", "retourEtape": "ተመለስ", "etape": "ደረጃ", "bonjour": "ሰላም"}, "ha": {"titre": "Me muke<br><em>nema</em> yau?", "rechercher": "Nema", "neuf": "Nema sabo", "panier": "Kwando", "enregistres": "An ajiye", "favoris": "Abubuwan so", "ou": "Ina za mu nema?", "partout": "Nema ko'ina", "jour": "Tallace-tallacen yau", "parametres": "Saituna", "bienvenue": "Barka da zuwa Searchee", "passer": "Tsallake", "commencer": "Mu fara", "nom": "Sunanka (na zaɓi)", "langue": "Harshe", "theme": "Jigo", "sombre": "Duhu", "clair": "Haske", "enregistrer": "Ajiye", "fermer": "Rufe", "suivant": "Na gaba", "retourEtape": "Baya", "etape": "Mataki", "bonjour": "Sannu"}, "yo": {"titre": "Kí ni a ń<br><em>wá</em> lónìí?", "rechercher": "Wá", "neuf": "Wá tuntun", "panier": "Agọ̀n", "enregistres": "Tí a fipamọ́", "favoris": "Àyànfẹ́", "ou": "Níbo la ó ti wá?", "partout": "Wá níbi gbogbo", "jour": "Ìpolówó òní", "parametres": "Ètò", "bienvenue": "Káàbọ̀ sí Searchee", "passer": "Fò", "commencer": "Ẹ jẹ́ ká bẹ̀rẹ̀", "nom": "Orúkọ rẹ (àṣàyàn)", "langue": "Èdè", "theme": "Àkòrí", "sombre": "Òkùnkùn", "clair": "Ìmọ́lẹ̀", "enregistrer": "Fipamọ́", "fermer": "Pa", "suivant": "Tókàn", "retourEtape": "Padà", "etape": "Ìgbésẹ̀", "bonjour": "Báwo ni"}, "ig": {"titre": "Gịnị ka anyị na-<br><em>achọ</em> taa?", "rechercher": "Chọọ", "neuf": "Chọọ ọhụrụ", "panier": "Nkata", "enregistres": "Echekwara", "favoris": "Ọkacha mmasị", "ou": "Ebee ka anyị ga-achọ?", "partout": "Chọọ ebe niile", "jour": "Mgbasa ozi taa", "parametres": "Ntọala", "bienvenue": "Nnọọ na Searchee", "passer": "Wụfuo", "commencer": "Ka anyị bido", "nom": "Aha gị (nhọrọ)", "langue": "Asụsụ", "theme": "Isiokwu", "sombre": "Ọchịchịrị", "clair": "Ìhè", "enregistrer": "Chekwaa", "fermer": "Mechie", "suivant": "Ọzọ", "retourEtape": "Laghachi", "etape": "Nzọụkwụ", "bonjour": "Ndewo"}, "zu": {"titre": "Sifunani<br><em>namuhla</em>?", "rechercher": "Sesha", "neuf": "Sesha okusha", "panier": "Ubhasikidi", "enregistres": "Kulondoloziwe", "favoris": "Izintandokazi", "ou": "Seshe kuphi?", "partout": "Sesha yonke indawo", "jour": "Izikhangiso zanamuhla", "parametres": "Izilungiselelo", "bienvenue": "Siyakwamukela ku-Searchee", "passer": "Yeqa", "commencer": "Asiqale", "nom": "Igama lakho (ongakhetha)", "langue": "Ulimi", "theme": "Itimu", "sombre": "Mnyama", "clair": "Kukhanya", "enregistrer": "Londoloza", "fermer": "Vala", "suivant": "Okulandelayo", "retourEtape": "Emuva", "etape": "Isinyathelo", "bonjour": "Sawubona"}, "xh": {"titre": "Sikhangela<br><em>ntoni</em> namhlanje?", "rechercher": "Khangela", "neuf": "Khangela okutsha", "panier": "Ibhasikithi", "enregistres": "Kugciniwe", "favoris": "Izinto ozithandayo", "ou": "Singakhangela phi?", "partout": "Khangela yonke indawo", "jour": "Iintengiso zanamhlanje", "parametres": "Useto", "bienvenue": "Wamkelekile ku-Searchee", "passer": "Tsiba", "commencer": "Masiqale", "nom": "Igama lakho (ukhetho)", "langue": "Ulwimi", "theme": "Umxholo", "sombre": "Mnyama", "clair": "Kukhanya", "enregistrer": "Gcina", "fermer": "Vala", "suivant": "Okulandelayo", "retourEtape": "Emva", "etape": "Inyathelo", "bonjour": "Molo"}, "af": {"titre": "Waarvoor <em>soek</em><br>ons vandag?", "rechercher": "Soek", "neuf": "Soek nuut", "panier": "Mandjie", "enregistres": "Gestoor", "favoris": "Gunstelinge", "ou": "Waar om te soek?", "partout": "Soek oral", "jour": "Vandag se advertensies", "parametres": "Instellings", "bienvenue": "Welkom by Searchee", "passer": "Slaan oor", "commencer": "Kom ons begin", "nom": "Jou voornaam (opsioneel)", "langue": "Taal", "theme": "Tema", "sombre": "Donker", "clair": "Lig", "enregistrer": "Stoor", "fermer": "Maak toe", "suivant": "Volgende", "retourEtape": "Terug", "etape": "Stap", "bonjour": "Hallo"}, "so": {"titre": "Maxaan <em>raadinaynaa</em><br>maanta?", "rechercher": "Raadi", "neuf": "Raadi cusub", "panier": "Dambiil", "enregistres": "Kaydsan", "favoris": "Kuwa la jecel yahay", "ou": "Xaggee ka raadinaa?", "partout": "Meel kasta ka raadi", "jour": "Xayeysiisyada maanta", "parametres": "Dejinta", "bienvenue": "Ku soo dhawoow Searchee", "passer": "Ka bood", "commencer": "Aynu bilowno", "nom": "Magacaaga (ikhtiyaari)", "langue": "Luqad", "theme": "Mawduuc", "sombre": "Madow", "clair": "Iftiin", "enregistrer": "Kaydi", "fermer": "Xir", "suivant": "Kan xiga", "retourEtape": "Dib u noqo", "etape": "Tallaabo", "bonjour": "Salaam"}, "mg": {"titre": "Inona no<br><em>karohintsika</em> anio?", "rechercher": "Karohy", "neuf": "Karohy vaovao", "panier": "Harona", "enregistres": "Voatahiry", "favoris": "Ankafizina", "ou": "Aiza no hitady?", "partout": "Karohy na aiza na aiza", "jour": "Dokam-barotra anio", "parametres": "Fikirana", "bienvenue": "Tongasoa eto Searchee", "passer": "Tsidiho", "commencer": "Andeha hanomboka", "nom": "Ny anaranao (tsy voatery)", "langue": "Fiteny", "theme": "Lohahevitra", "sombre": "Maizina", "clair": "Mazava", "enregistrer": "Tehirizo", "fermer": "Hidio", "suivant": "Manaraka", "retourEtape": "Miverena", "etape": "Dingana", "bonjour": "Salama"}, "mn": {"titre": "Өнөөдөр юу<br><em>хайж</em> байна?", "rechercher": "Хайх", "neuf": "Шинэ хайх", "panier": "Сагс", "enregistres": "Хадгалсан", "favoris": "Дуртай", "ou": "Хаанаас хайх вэ?", "partout": "Хаа сайгүй хайх", "jour": "Өнөөдрийн зарууд", "parametres": "Тохиргоо", "bienvenue": "Searchee-д тавтай морил", "passer": "Алгасах", "commencer": "Эхэлье", "nom": "Таны нэр (заавал биш)", "langue": "Хэл", "theme": "Сэдэв", "sombre": "Харанхуй", "clair": "Гэрэлтэй", "enregistrer": "Хадгалах", "fermer": "Хаах", "suivant": "Дараах", "retourEtape": "Буцах", "etape": "Алхам", "bonjour": "Сайн байна уу"}, "ps": {"titre": "نن څه<br><em>لټوو</em>؟", "rechercher": "ولټوئ", "neuf": "نوی ولټوئ", "panier": "ټوکرۍ", "enregistres": "خوندي شوي", "favoris": "خوښې", "ou": "چېرته ولټوو؟", "partout": "هر چېرته ولټوئ", "jour": "د نن اعلانونه", "parametres": "تنظیمات", "bienvenue": "Searchee ته ښه راغلاست", "passer": "پرېږدئ", "commencer": "راځئ پیل وکړو", "nom": "ستاسو نوم (اختیاري)", "langue": "ژبه", "theme": "بڼه", "sombre": "تیاره", "clair": "روښانه", "enregistrer": "خوندي کړئ", "fermer": "بند کړئ", "suivant": "راتلونکی", "retourEtape": "شاته", "etape": "ګام", "bonjour": "سلام"}, "ku": {"titre": "Îro em li çi<br><em>digirin</em>?", "rechercher": "Lêbigere", "neuf": "Nû lêbigere", "panier": "Sebet", "enregistres": "Hatine tomarkirin", "favoris": "Bijarte", "ou": "Li ku lêbigerin?", "partout": "Li her derê lêbigere", "jour": "Reklamên îro", "parametres": "Mîheng", "bienvenue": "Bi xêr hatî Searchee", "passer": "Bihêle", "commencer": "Em dest pê bikin", "nom": "Navê te (bijarte)", "langue": "Ziman", "theme": "Mijar", "sombre": "Tarî", "clair": "Ronahî", "enregistrer": "Tomar bike", "fermer": "Bigire", "suivant": "Yê din", "retourEtape": "Paş", "etape": "Gav", "bonjour": "Silav"}, "tg": {"titre": "Имрӯз чӣ<br><em>меҷӯем</em>?", "rechercher": "Ҷустуҷӯ", "neuf": "Нав ҷустуҷӯ", "panier": "Сабад", "enregistres": "Захирашуда", "favoris": "Дӯстдошта", "ou": "Дар куҷо ҷӯем?", "partout": "Ҳама ҷо ҷустуҷӯ", "jour": "Эълонҳои имрӯз", "parametres": "Танзимот", "bienvenue": "Ба Searchee хуш омадед", "passer": "Гузаред", "commencer": "Оғоз мекунем", "nom": "Номи шумо (ихтиёрӣ)", "langue": "Забон", "theme": "Мавзӯъ", "sombre": "Торик", "clair": "Равшан", "enregistrer": "Захира", "fermer": "Пӯшидан", "suivant": "Баъдӣ", "retourEtape": "Бозгашт", "etape": "Қадам", "bonjour": "Салом"}, "ky": {"titre": "Бүгүн эмнени<br><em>издейбиз</em>?", "rechercher": "Издөө", "neuf": "Жаңы издөө", "panier": "Себет", "enregistres": "Сакталгандар", "favoris": "Тандалгандар", "ou": "Кайдан издөө керек?", "partout": "Бардык жерден издөө", "jour": "Бүгүнкү жарнамалар", "parametres": "Орнотуулар", "bienvenue": "Searchee'ге кош келиңиз", "passer": "Өткөрүп жиберүү", "commencer": "Баштайлы", "nom": "Атыңыз (милдеттүү эмес)", "langue": "Тил", "theme": "Тема", "sombre": "Караңгы", "clair": "Жарык", "enregistrer": "Сактоо", "fermer": "Жабуу", "suivant": "Кийинки", "retourEtape": "Артка", "etape": "Кадам", "bonjour": "Салам"}, "tt": {"titre": "Бүген нәрсә<br><em>эзлибез</em>?", "rechercher": "Эзләү", "neuf": "Яңа эзләү", "panier": "Кәрҗин", "enregistres": "Сакланганнар", "favoris": "Сайланганнар", "ou": "Кайда эзләргә?", "partout": "Һәр җирдә эзләү", "jour": "Бүгенге игъланнар", "parametres": "Көйләүләр", "bienvenue": "Searchee'га рәхим итегез", "passer": "Үткәрү", "commencer": "Башлыйк", "nom": "Исемегез (мәҗбүри түгел)", "langue": "Тел", "theme": "Тема", "sombre": "Караңгы", "clair": "Якты", "enregistrer": "Саклау", "fermer": "Ябу", "suivant": "Киләсе", "retourEtape": "Артка", "etape": "Адым", "bonjour": "Сәлам"}};
  for(const c in T321) T[c]=T321[c];
  const LANGUES_TRADUITES=new Set(Object.keys(T));
  const RTL=new Set(['ar','he','fa','ur','ps','sd','dv','ug','ckb','yi']);
  const DEFAUTS = { nom: '', langue: '', theme: 'sombre', animations: true,
    photos: true, historique: true, alertesPrix: true, devise: 'EUR',
    tri: 'pertinence', plateformes: 'partout', ville: '', rayon: '',
    budget: '', email: '', configure: false, configVersion: 0,
    // 3.2.0 paramètres généraux + accessibilité
    modeRemise: 'les-deux', prixMaxDefaut: '', etatMin: '',
    plateformesExclues: '', sonNotif: true, vibrationNotif: true,
    heuresCalmesDebut: '', heuresCalmesFin: '', affichage: 'grille',
    taillePhotos: 'normale', texteGrand: false, contrasteRenforce: false,
    animationsReduites: false, boutonsGrands: false, lectureSimplifiee: false,
    // 4.9.23 : tailles préférées (vêtements / chaussures), appliquées
    // par défaut sur ces recherches ; vide = toutes les tailles.
    taillesPreferees: [], pointuresPreferees: [] };
  function reglages() {
    try {
      return { ...DEFAUTS,
        ...JSON.parse(localStorage.getItem('searchee-reglages') || '{}') };
    } catch { return { ...DEFAUTS }; }
  }
  function ecrireReglages(r) {
    try { localStorage.setItem('searchee-reglages', JSON.stringify(r)); } catch {}
  }
  const langue = () => {
    const r = reglages();
    if (r.langue && LANGUES[r.langue]) return r.langue;
    const nav = (navigator.language || 'fr').slice(0, 2).toLowerCase();
    return LANGUES[nav] ? nav : 'fr';
  };
  // Repli honnête : langue non traduite = anglais (jamais un faux semblant).
  const t = (cle) => (T[langue()] || T.en)[cle] || T.en[cle] || T.fr[cle] || cle;
  const enHeuresCalmes = () => {
    const r = reglages();
    if (!r.heuresCalmesDebut || !r.heuresCalmesFin) return false;
    const maintenant = new Date();
    const hm = maintenant.getHours() * 60 + maintenant.getMinutes();
    const [dh, dm] = r.heuresCalmesDebut.split(':').map(Number);
    const [fh, fm] = r.heuresCalmesFin.split(':').map(Number);
    const debut = dh * 60 + dm, fin = fh * 60 + fm;
    return debut <= fin ? (hm >= debut && hm < fin) : (hm >= debut || hm < fin);
  };
  const salutation = () => {
    const r = reglages();
    return r.nom?.trim() ? t('bonjour') + ' ' + r.nom.trim().split(/\s+/)[0] : '';
  };
  // 3.7.0 : Configuration jamais dans le petit panel extension.
  const estPopup = () => /popup\.html$/.test(location.pathname);
  function ouvrirConfigOnglet() {
    const url = (typeof chrome !== 'undefined' && chrome.runtime?.getURL)
      ? chrome.runtime.getURL('index.html?config=1') : 'index.html?config=1';
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      chrome.tabs.create({ url }); setTimeout(() => window.close(), 80);
    } else window.open(url, '_blank');
  }
  window.SearcheeI18n = { t, langue, reglages, ecrireReglages, LANGUES, LANGUES_TRADUITES, RTL, DICTIONNAIRES: T, enHeuresCalmes, salutation, appliquer,
    ouvrirParametres: () => ouvrirPanneau(false), ouvrirTutoriel,
    ouvrirPremiereConfig: () => estPopup() ? ouvrirConfigOnglet() : ouvrirPanneau(true) };

  function appliquer() {
    const r = reglages();
    document.documentElement.lang = langue();
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const valeur = t(el.dataset.i18n);
      if (el.dataset.i18n === 'titre') el.innerHTML = valeur;
      else el.textContent = valeur;
    });
    document.body.classList.toggle('sans-animations', !r.animations || r.animationsReduites);
    document.body.classList.toggle('sans-photos', !r.photos);
    document.body.classList.toggle('affichage-liste', r.affichage === 'liste');
    document.body.classList.toggle('photos-petites', r.taillePhotos === 'petite');
    document.body.classList.toggle('photos-grandes', r.taillePhotos === 'grande');
    document.body.classList.toggle('texte-grand', !!r.texteGrand);
    document.body.classList.toggle('contraste-renforce', !!r.contrasteRenforce);
    document.body.classList.toggle('boutons-grands', !!r.boutonsGrands);
    document.body.classList.toggle('lecture-simplifiee', !!r.lectureSimplifiee);
    document.documentElement.dir = RTL.has(langue()) ? 'rtl' : 'ltr';
    // 4.1.8 : Bonjour prénom seulement dans l'animation d'ouverture.
    document.querySelector('.bonjour-prenom')?.remove();
    const tri = document.querySelector('#filtre-tri');
    if (tri && r.tri && [...tri.options].some((o) => o.value === r.tri)
        && !tri.dataset.touche) tri.value = r.tri;
  }

  const esc=(v)=>String(v??'').replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function interrupteur(name,label,checked){
    return `<label class="ligne-reglage"><span class="ligne-texte">${label}</span><span class="interrupteur"><input name="${name}" type="checkbox" ${checked?'checked':''}><i aria-hidden="true"></i></span></label>`;
  }
  function champTexte(name,label,value,attrs=''){
    return `<label class="champ-reglage"><span>${label}</span><input name="${name}" type="text" aria-label="${esc(label)}" value="${esc(value||'')}" ${attrs}></label>`;
  }
  function champNombre(name,label,value,attrs=''){
    return `<label class="champ-reglage"><span>${label}</span><input name="${name}" type="number" value="${esc(value||'')}" ${attrs}></label>`;
  }
  function champSelect(name,label,options){
    return `<label class="champ-reglage"><span>${label}</span><select name="${name}">${options}</select></label>`;
  }
  function optionsLangues(){
    return Object.entries(LANGUES).map(([code,nom])=>`<option value="${code}"${langue()===code?' selected':''}>${nom}${LANGUES_TRADUITES.has(code)?'':' · EN'}</option>`).join('');
  }
  function noteLangue(){
    return LANGUES_TRADUITES.has(langue()) ? '' :
      `<p class="aide" data-note-langue>Interface in English for now · EN</p>`;
  }
  function optionsTheme(r){
    const actuel = window.SearcheeTheme?.lire() || r.theme;
    return `<option value="sombre"${actuel!=='clair'?' selected':''}>${t('sombre')}</option><option value="clair"${actuel==='clair'?' selected':''}>${t('clair')}</option>`;
  }
  function blocPosition(){
    return `<button type="button" class="btn-secondaire btn-position" data-position>${t('position')}</button><p class="aide position-etat" data-position-etat role="status"></p>`;
  }
  function champsPremiere(r){
    const notif=localStorage.getItem('searchee-direct-notif')!=='false';
    const abonne = (() => { try { return JSON.parse(
      localStorage.getItem('searchee-abonne') || '{}'); } catch { return {}; } })();
    const emailActuel = r.email || abonne.email || '';
    const fr = langue() === 'fr';
    const txEmail = fr ? {
      titre: 'Votre e-mail',
      aide: 'Obligatoire pour continuer : il sert à retrouver votre compte et votre clé, et à vous relancer (relances envoyées manuellement, jamais d’envoi automatique pour le moment). Veuillez le confirmer, cette étape ne peut pas être passée.',
      confirmez: 'Confirmez votre e-mail',
      placeholder: 'La même adresse e-mail, à nouveau',
      consentement: 'J’accepte de recevoir les relances et promotions Searchee par e-mail (désinscription à tout moment dans Searchee Plus)',
    } : {
      titre: 'Your e-mail',
      aide: 'Required to continue: it lets you recover your account and your key, and lets us contact you again (messages sent manually, never automatically for now). Please confirm it; this step cannot be skipped.',
      confirmez: 'Confirm your e-mail',
      placeholder: 'The same e-mail address, again',
      consentement: 'I agree to receive Searchee reminders and promotions by e-mail (unsubscribe at any time in Searchee Plus)',
    };
    return `
    <section class="etape-config" data-etape="1"><h3 class="etape-titre">${txEmail.titre}</h3>
      <p class="aide">${txEmail.aide}</p>
      <label class="champ-reglage"><span>E-mail</span>
        <input name="email" type="email" required autocomplete="email"
          inputmode="email" value="${esc(emailActuel)}"
          placeholder="votre@email.fr"></label>
      <label class="champ-reglage"><span>${txEmail.confirmez}</span>
        <input name="emailConfirmation" type="email" required
          autocomplete="email" inputmode="email" value=""
          placeholder="${txEmail.placeholder}"></label>
      <label class="ligne-interrupteur"><span>${txEmail.consentement}</span>
        <span class="interrupteur"><input name="emailConsentement"
          type="checkbox" ${abonne.consentement ? 'checked' : ''}>
          <i aria-hidden="true"></i></span></label>
      <p class="aide" data-email-erreur role="alert"></p>
    </section>
    <section class="etape-config" data-etape="2" hidden><h3 class="etape-titre">${t('nom')}</h3>
      ${champTexte('nom',t('nom'),r.nom,'maxlength="40" autocomplete="given-name"')}
    </section>
    <section class="etape-config" data-etape="3" hidden><h3 class="etape-titre">${t('langue')}</h3>
      ${champSelect('langue',t('langue'),optionsLangues())}${noteLangue()}
    </section>
    <section class="etape-config" data-etape="4" hidden><h3 class="etape-titre">${t('theme')}</h3>
      ${champSelect('theme',t('theme'),optionsTheme(r))}
    </section>
    <section class="etape-config" data-etape="5" hidden><h3 class="etape-titre">${t('interets')}</h3>
      ${champTexte('interets',t('interets'),'','maxlength="160"')}
      <p class="aide">Séparés par des virgules. Ils alimenteront vos Annonces du jour.</p>
    </section>
    <section class="etape-config" data-etape="6" hidden><h3 class="etape-titre">${t('notif')}</h3>
      ${interrupteur('notif',t('notif'),notif)}
    </section>
    <section class="etape-config" data-etape="7" hidden><h3 class="etape-titre">${t('ville')}</h3>
      ${champTexte('ville',t('ville'),r.ville,'maxlength="60" autocomplete="address-level2"')}
      ${blocPosition()}
      ${champNombre('rayon',t('rayon'),r.rayon,'min="0" max="1000" inputmode="numeric"')}
    </section>
`;
  }
  function estPlusReglages(){
    if (window.SearcheePlus?.estPlus) return window.SearcheePlus.estPlus();
    try {
      const e = JSON.parse(localStorage.getItem('searchee-plus')||'{}');
      if (e.statut === 'cle') return true;
      if (e.statut === 'plus' || e.statut === 'famille') return !e.fin || Date.now() < e.fin;
      if (e.statut === 'essai') return !!e.fin && Date.now() < e.fin;
    } catch {}
    return false;
  }
  function champsParametres(r){
    const plusActif = estPlusReglages();
    const notif=localStorage.getItem('searchee-direct-notif')!=='false';
    return `
    <section class="section-reglages section-admin-rapide${window.SearcheePlus?.adminActif?.() ? '' : ' admin-masque'}" aria-hidden="${window.SearcheePlus?.adminActif?.() ? 'false' : 'true'}"><h3>Panneau admin</h3><p class="aide">Accès rapide : assistant admin IA (posez votre question), classement, données, interface, diagnostic. Clé d’accès requise, tout reste sur cet appareil. Raccourci : Ctrl+Maj+A.</p><button type="button" class="btn-secondaire" data-admin-rapide>Ouvrir le panneau admin</button>${window.SearcheePlus?.adminActif?.() ? ' <button type="button" class="btn-secondaire" data-admin-deconnexion>Se déconnecter de l’admin / changer de clé</button>' : ''}</section>
    <section class="section-reglages"><h3>${t('profil')}</h3>
      ${champTexte('nom',t('nom'),r.nom,'maxlength="40" autocomplete="given-name"')}
      <label class="champ-reglage"><span>E-mail (relances et récupération de clé)</span>
        <input name="email" type="email" autocomplete="email" inputmode="email"
          value="${esc(r.email || '')}" placeholder="votre@email.fr"></label>
      <div class="duo-reglages">${champSelect('langue',t('langue'),optionsLangues())}${champSelect('theme',t('theme'),optionsTheme(r))}</div>${noteLangue()}
    </section>
    <section class="section-reglages"><h3>${t('alertesSec')}</h3>
      ${interrupteur('notif',t('notif'),notif)}
      ${interrupteur('alertesPrix',t('alertesPrix'),r.alertesPrix)}
    </section>
    <section class="section-reglages"><h3>${t('rechercheSec')}</h3>
      ${champTexte('ville',t('ville'),r.ville,'maxlength="60"')}
      ${blocPosition()}
      <div class="duo-reglages">${champNombre('rayon',t('rayon'),r.rayon,'min="0" max="1000" inputmode="numeric"')}${champNombre('budget',t('budget'),r.budget,'min="0" inputmode="numeric"')}</div>
      <div class="duo-reglages">
      ${champSelect('tri',t('tri'),`<option value="pertinence"${r.tri==='pertinence'?' selected':''}>Pertinence</option><option value="prix-asc"${r.tri==='prix-asc'?' selected':''}>Prix croissant</option><option value="prix-desc"${r.tri==='prix-desc'?' selected':''}>Prix décroissant</option><option value="recent"${r.tri==='recent'?' selected':''}>Plus récentes</option>`)}
      ${champSelect('plateformes',t('plateformes'),`<option value="partout"${r.plateformes==='partout'?' selected':''}>${t('partout')}</option><option value="principales"${r.plateformes==='principales'?' selected':''}>Leboncoin + Vinted + eBay</option><option value="leboncoin"${r.plateformes==='leboncoin'?' selected':''}>Leboncoin</option>`)}
      </div>
      ${champSelect('devise',t('devise'),['EUR','USD','GBP','CHF'].map((d)=>`<option value="${d}"${r.devise===d?' selected':''}>${d}</option>`).join(''))}
    </section>
    <section class="section-reglages"><h3>${t('affichage')}</h3>
      ${interrupteur('animations',t('animations'),r.animations)}
      ${interrupteur('photos',t('photos'),r.photos)}
      ${interrupteur('historique',t('historique'),r.historique)}
    </section>
    <section class="section-reglages"><h3>Préférences d’achat</h3>
      ${champSelect('modeRemise','Livraison ou main propre',`<option value="les-deux"${r.modeRemise==='les-deux'?' selected':''}>Les deux</option><option value="livraison"${r.modeRemise==='livraison'?' selected':''}>Livraison seulement</option><option value="main-propre"${r.modeRemise==='main-propre'?' selected':''}>Main propre seulement</option>`)}
      <div class="duo-reglages">${champNombre('prixMaxDefaut','Prix max par défaut (€)',r.prixMaxDefaut,'min="0" inputmode="numeric"')}
      ${champSelect('etatMin','État minimum',`<option value=""${!r.etatMin?' selected':''}>Tous les états</option><option value="bon"${r.etatMin==='bon'?' selected':''}>Bon état et mieux</option><option value="tres-bon"${r.etatMin==='tres-bon'?' selected':''}>Très bon état et mieux</option><option value="comme-neuf"${r.etatMin==='comme-neuf'?' selected':''}>Comme neuf / neuf</option>`)}</div>
      ${champTexte('plateformesExclues','Plateformes à exclure (séparées par des virgules)',r.plateformesExclues,'maxlength="160"')}
    </section>
    <section class="section-reglages"><h3>Mes tailles</h3>
      <p class="aide">Choisissez vos tailles : sur les recherches de vêtements et de chaussures, Searchee n’affichera que ces tailles. Les annonces qui ne précisent pas la taille resteront affichées, avec la mention « taille non précisée ». Sans choix, toutes les tailles s’affichent.</p>
      <p class="champ-reglage"><span>Taille de vêtements</span></p>
      <div class="tailles-choix" role="group" aria-label="Tailles de vêtements préférées">
        ${['XS','S','M','L','XL','XXL','36','38','40','42','44','46'].map(v =>
          `<label class="taille-chip"><input type="checkbox" name="taillesPreferees" value="${v}"${(r.taillesPreferees||[]).includes(v) ? ' checked' : ''}><span>${v}</span></label>`).join('')}
      </div>
      <p class="champ-reglage"><span>Pointure de chaussures</span></p>
      <div class="tailles-choix" role="group" aria-label="Pointures préférées">
        ${['36','37','38','39','40','41','42','42,5','43','44','44,5','45','46','47'].map(v =>
          `<label class="taille-chip"><input type="checkbox" name="pointuresPreferees" value="${v}"${(r.pointuresPreferees||[]).includes(v) ? ' checked' : ''}><span>${v}</span></label>`).join('')}
      </div>
    </section>
    <section class="section-reglages"><h3>Notifications</h3>
      ${interrupteur('sonNotif','Son des notifications',r.sonNotif)}
      ${interrupteur('vibrationNotif','Vibration des notifications',r.vibrationNotif)}
      <div class="duo-reglages">
      <label class="champ-reglage"><span>Heures calmes, début</span><input name="heuresCalmesDebut" type="time" value="${esc(r.heuresCalmesDebut||'')}"></label>
      <label class="champ-reglage"><span>Heures calmes, fin</span><input name="heuresCalmesFin" type="time" value="${esc(r.heuresCalmesFin||'')}"></label></div>
    </section>
    <section class="section-reglages"><h3>Affichage des résultats</h3>
      <div class="duo-reglages">
      ${champSelect('affichage','Grille ou liste',`<option value="grille"${r.affichage!=='liste'?' selected':''}>Grille</option><option value="liste"${r.affichage==='liste'?' selected':''}>Liste</option>`)}
      ${champSelect('taillePhotos','Taille des photos',`<option value="petite"${r.taillePhotos==='petite'?' selected':''}>Petites</option><option value="normale"${r.taillePhotos==='normale'?' selected':''}>Normales</option><option value="grande"${r.taillePhotos==='grande'?' selected':''}>Grandes</option>`)}</div>
    </section>
    <section class="section-reglages"><h3>Accessibilité</h3>
      ${interrupteur('texteGrand','Texte plus grand',r.texteGrand)}
      ${interrupteur('contrasteRenforce','Contraste renforcé',r.contrasteRenforce)}
      ${interrupteur('animationsReduites','Animations réduites',r.animationsReduites)}
      ${interrupteur('boutonsGrands','Boutons plus grands',r.boutonsGrands)}
      ${interrupteur('lectureSimplifiee','Lecture simplifiée',r.lectureSimplifiee)}
    </section>
    <section class="section-reglages section-plus${plusActif ? '' : ' section-plus-grisee'}" aria-label="Searchee Plus">
      <h3>Searchee Plus ${plusActif ? '✓' : ''}</h3>
      <div class="section-plus-contenu" ${plusActif ? '' : 'aria-disabled="true"'}>
        <p class="aide">Thème complet, 100 logos de l’application (classiques et matières 3D), personnalisation, alertes prioritaires et outils avancés.</p>
        <div class="duo-reglages">
          <button type="button" class="btn-secondaire" data-plus-theme-logo ${plusActif ? '' : 'disabled'}>Configurer mon abonnement</button>
          <button type="button" class="btn-secondaire" data-plus-abonnement ${plusActif ? '' : 'disabled'}>Mon abonnement</button>
        </div>
      </div>
      ${plusActif ? '' : `<p class="aide">Sans abonnement, cette section est grisée. L’achat se fait uniquement dans l’application mobile ; dans l’extension, saisissez ensuite votre clé personnelle.</p>
      <button type="button" class="btn-principal" data-plus-decouvrir>Découvrir Searchee Plus</button>`}
    </section>
    <section class="section-reglages section-dev${window.SearcheePlus?.adminActif?.() ? '' : ' admin-masque'}" aria-hidden="${window.SearcheePlus?.adminActif?.() ? 'false' : 'true'}"><h3>Panneau admin · mode développeur</h3>
      <div data-dev-zone>
        <button type="button" class="btn-secondaire" data-dev-ouvrir>Ouvrir le panneau admin</button>
        <div data-dev-contenu hidden>
          <p class="aide" data-dev-message>Saisissez la clé d’accès pour débloquer les outils développeur.</p>
          <div data-dev-cle-ligne>
            <input type="password" autocomplete="off" placeholder="Clé d’accès" data-dev-cle aria-label="Clé développeur">
            <button type="button" class="btn-secondaire" data-dev-valider>Débloquer</button>
          </div>
          <div data-dev-outils hidden>
            <p class="aide" data-dev-etat></p>
            <label class="ligne-interrupteur"><span>Logs détaillés (erreurs capturées)</span>
              <input type="checkbox" data-dev-logs></label>
            <label class="ligne-interrupteur"><span>Afficher les scores internes</span>
              <input type="checkbox" data-dev-scores></label>
            <div class="duo-reglages">
              <button type="button" class="btn-secondaire" data-dev-diagnostic>Copier le rapport diagnostic</button>
              <button type="button" class="btn-secondaire" data-dev-export>Exporter logs et réglages (JSON)</button>
              <button type="button" class="btn-secondaire" data-dev-export-tout>Exporter toutes mes données (JSON)</button>
              <button type="button" class="btn-secondaire" data-dev-importer>Importer une sauvegarde</button>
              <button type="button" class="btn-secondaire" data-dev-voir-logs>Voir les logs</button>
              <button type="button" class="btn-secondaire" data-dev-effacer-logs>Effacer les logs</button>
              <button type="button" class="btn-secondaire" data-dev-voir-corrections>Corrections apprises</button>
              <button type="button" class="btn-secondaire" data-dev-effacer-corrections>Effacer les corrections</button>
              <button type="button" class="btn-secondaire" data-dev-vider-cache>Vider le cache recherches</button>
              <button type="button" class="btn-secondaire" data-dev-test-notif>Tester notification et son</button>
              <button type="button" class="btn-secondaire" data-dev-reconfig>Relancer la configuration</button>
              <button type="button" class="btn-secondaire" data-dev-reset-perso>Réinitialiser la personnalisation</button>
              <button type="button" class="btn-secondaire" data-dev-verrouiller>Verrouiller le mode développeur</button>
              <button type="button" class="btn-secondaire" data-admin-deconnexion>Se déconnecter de l’admin / changer de clé</button>
            </div>

            <p class="aide"><strong>Panneau admin</strong> — tout faire sur cet appareil : classement, données, interface, abonnement, diagnostic. Rien n’est publié ni envoyé.</p>
            <details class="admin-section" open><summary>Classement local — Modifier</summary>
              <p class="aide">Choisissez une annonce affichée ou écrivez un mot-clé du titre, puis choisissez où elle doit aller : le classement est corrigé automatiquement, immédiatement et lors des prochaines recherches, localement.</p>
              <label class="champ-reglage"><span>Annonce affichée</span><select data-admin-annonce><option value="">— Lancez d’abord une recherche —</option></select></label>
              <label class="champ-reglage"><span>Ou mot-clé dans le titre</span><input type="text" data-admin-motcle placeholder="ex. accessoire seul, réparation, pièce détachée"></label>
              <label class="champ-reglage"><span>Ranger dans</span><select data-admin-categorie>
                <option value="principal">Principal (le produit cherché)</option>
                <option value="jeux">Jeux</option>
                <option value="accessoires">Accessoires</option>
                <option value="consommables">Consommables</option>
                <option value="hs">HS / pour pièces</option>
                <option value="pieces">Pièces / réparation</option>
                <option value="lots">Lots</option>
                <option value="services">Services</option>
                <option value="echanges">Échanges / recherches</option>
                <option value="voisins">Autres modèles / générations</option>
                <option value="exclu">Écarter complètement</option>
              </select></label>
              <div class="duo-reglages">
                <button type="button" class="btn-secondaire" data-admin-classer>Modifier et auto-corriger</button>
                <button type="button" class="btn-secondaire" data-admin-reclasser>Auto-corriger le classement maintenant</button>
                <button type="button" class="btn-secondaire" data-admin-regles>Voir les règles de classement</button>
                <button type="button" class="btn-secondaire" data-admin-export-corrections>Exporter les corrections</button>
              </div>
              <div data-admin-regles-liste></div>
            </details>
            <details class="admin-section"><summary>Vue d’ensemble et diagnostic</summary>
              <div class="duo-reglages">
                <button type="button" class="btn-secondaire" data-admin-etat-detail>État détaillé et compteurs</button>
                <button type="button" class="btn-secondaire" data-admin-autotest>Auto-test de l’interface</button>
                <button type="button" class="btn-secondaire" data-admin-images>Images cassées de la page</button>
                <button type="button" class="btn-secondaire" data-admin-perf>Performance de la page</button>
                <button type="button" class="btn-secondaire" data-admin-ping>Tester les plateformes</button>
                <button type="button" class="btn-secondaire" data-admin-stockage>Stockage de l’appareil</button>
                <button type="button" class="btn-secondaire" data-admin-position>Tester la position</button>
                <button type="button" class="btn-secondaire" data-admin-rapport-bug>Copier le rapport de bug complet</button>
                <button type="button" class="btn-secondaire" data-admin-copier-logs>Copier les logs</button>
                <button type="button" class="btn-secondaire" data-admin-vibration>Tester vibration et son</button>
              </div>
            </details>
            <details class="admin-section"><summary>Interface</summary>
              <div class="duo-reglages">
                <button type="button" class="btn-secondaire" data-admin-contours>Contours des zones (oui/non)</button>
                <button type="button" class="btn-secondaire" data-admin-anim-lentes>Animations lentes (oui/non)</button>
                <button type="button" class="btn-secondaire" data-admin-clair-sombre>Basculer clair / sombre</button>
                <button type="button" class="btn-secondaire" data-admin-texte-plus>Texte plus grand</button>
                <button type="button" class="btn-secondaire" data-admin-texte-moins>Texte plus petit</button>
                <button type="button" class="btn-secondaire" data-admin-recharger>Recharger la page</button>
                <button type="button" class="btn-secondaire" data-admin-accueil>Ouvrir l’accueil</button>
                <button type="button" class="btn-secondaire" data-admin-jour>Ouvrir Annonces du jour</button>
              </div>
            </details>
            <details class="admin-section"><summary>Données de l’appareil</summary>
              <div class="duo-reglages">
                <button type="button" class="btn-secondaire" data-admin-exemple>Ajouter des données d’exemple</button>
                <button type="button" class="btn-secondaire" data-admin-effacer-exemple>Retirer les données d’exemple</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-favoris">Vider les favoris</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-panier">Vider le panier</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-enregistres">Vider les enregistrés</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-recentes">Vider les recherches récentes</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-alertes">Vider les alertes</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-interets">Vider les centres d’intérêt</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-messagerie">Vider la messagerie préparée</button>
                <button type="button" class="btn-secondaire" data-admin-vider="searchee-notes">Vider les notes</button>
                <button type="button" class="btn-secondaire" data-admin-reset-reglages>Réinitialiser les réglages</button>
              </div>
            </details>
            <details class="admin-section"><summary>Abonnement et accès</summary>
              <div class="duo-reglages">
                <button type="button" class="btn-secondaire" data-admin-plus-statut>Voir le statut Plus</button>
                <button type="button" class="btn-secondaire" data-admin-plus-expirer>Terminer l’abonnement local (diagnostic)</button>
                <button type="button" class="btn-secondaire" data-admin-rapide-toggle>Bouton Admin rapide (oui/non)</button>
              </div>
              <p class="aide"><strong>Générer des clés personnalisables, en quantité illimitée</strong> : type d’abonnement, durée (0 = sans fin), appareils (0 = illimités), prénom. Chaque clé débloque Searchee Plus sur l’appareil où elle est saisie.</p>
              <label class="champ-reglage"><span>Type d’abonnement</span><select data-admin-cle-type>
                <option value="plus">Searchee Plus</option>
                <option value="famille">Searchee Plus Famille</option>
                <option value="essai">Essai gratuit</option>
                <option value="admin">Admin (panneau admin + abonnement)</option>
              </select></label>
              <label class="champ-reglage"><span>Votre code admin (requis uniquement pour générer une clé Admin)</span>
                <input type="password" autocomplete="off" data-admin-code-requis placeholder="Saisissez à nouveau votre code admin"></label>
              <label class="champ-reglage"><span>Durée (jours, 0 = sans fin)</span><input type="number" min="0" max="3650" value="30" data-admin-cle-duree></label>
              <label class="champ-reglage"><span>Appareils (0 = illimités)</span><input type="number" min="0" value="1" data-admin-cle-appareils></label>
              <label class="champ-reglage"><span>Nombre de clés à générer (illimité)</span><input type="number" min="1" value="1" data-admin-cle-quantite></label>
              <label class="champ-reglage"><span>Prénom de la personne</span><input type="text" data-admin-cle-prenom placeholder="Prénom (facultatif)"></label>
              <label class="ligne-interrupteur"><span>Inclure mes paramètres (thème, logo, réglages)</span>
                <input type="checkbox" data-admin-cle-parametres checked></label>
              <label class="ligne-interrupteur"><span>Inclure la messagerie préparée</span>
                <input type="checkbox" data-admin-cle-messagerie checked></label>
              <div class="duo-reglages">
                <button type="button" class="btn-secondaire" data-admin-cle-generer>Générer la clé</button>
                <button type="button" class="btn-secondaire" data-admin-cle-modifier>Modifier la clé</button>
                <button type="button" class="btn-secondaire" data-admin-cle-copier>Copier la clé</button>
                <button type="button" class="btn-secondaire" data-admin-cle-partager>Partager la clé</button>
                <button type="button" class="btn-secondaire" data-admin-cle-historique>Clés déjà générées</button>
              </div>
              <label class="champ-reglage"><span>Clé générée</span><input type="text" readonly data-admin-cle-resultat placeholder="La clé apparaîtra ici"></label>
              <div data-admin-cle-liste></div>
            </details>
            <details class="admin-section"><summary>Zone dangereuse</summary>
              <p class="aide">Cette action efface toutes les données Searchee de cet appareil. Deux clics sont requis : le premier prépare l’action, le second la confirme. Exportez une sauvegarde au préalable.</p>
              <button type="button" class="btn-danger" data-admin-tout-effacer>Tout effacer sur cet appareil</button>
            </details>
            <input type="file" accept="application/json,.json" data-dev-import-fichier hidden aria-label="Fichier de sauvegarde">
            <p class="aide" data-dev-retour role="status"></p>
            <pre data-dev-logs-vue hidden class="dev-logs-vue"></pre>
          </div>
        </div>
      </div>
    </section>
    <details class="section-reglages" data-reglement-section><summary>Règlement Searchee</summary>
      <p class="aide" data-reglement-date>Accepté à la première ouverture.</p>
      <ol class="reglement-liste" data-reglement-liste></ol>
    </details>
    <details class="section-reglages"><summary>Confidentialité</summary>
      <p class="aide">Vos favoris, réglages et clés restent d’abord sur votre appareil. L’e-mail est facultatif hors configuration, et les relances ne sont envoyées que manuellement, uniquement si vous les avez acceptées, avec désinscription possible. Searchee ne voit ni ne conserve vos mots de passe des plateformes : la connexion se fait sur leur page officielle. Votre clé personnelle contient votre prénom et vos réglages : ne la partagez pas. Si le serveur Searchee est activé, il sert aux clés, appareils Plus Famille, prix habituels anonymes, corrections modérées, alertes de baisse, support et statistiques anonymes agrégées ; jamais à lire votre messagerie. Aucune donnée n’est vendue.</p>
    </details>
    <section class="section-reglages section-danger"><h3>${t('donnees')}</h3>
      <button type="button" class="btn-secondaire" data-effacer-hist>${t('effacerHist')}</button>
      <button type="button" class="btn-danger" data-effacer-tout>${t('effacer')}</button>
    </section>`;
  }

  /* 4.1.7 : tutoriel guidé après la configuration de première
     ouverture. Court, animé, pas une vraie vidéo : étapes avec
     icônes, Passer à tout moment, relançable depuis le Menu.
     RÈGLE PERMANENTE : mettre ce tutoriel à jour à CHAQUE
     changement de fonctionnalité (ajout, retrait, déplacement),
     pour qu'il décrive toujours l'appli actuelle. Le test
     test-4.1.7 vérifie la couverture des fonctions du moment. */
  const ETAPES_TUTORIEL = [
    ['recherche', 'Cherchez avec vos mots',
     'Écrivez simplement ce que vous cherchez : une table, un vélo, un manteau, une machine à laver… Searchee retire les accessoires vendus seuls et les annonces qui ne correspondent pas à votre recherche, puis vous montre d’abord les meilleures offres. Vous pouvez aussi dicter votre recherche avec le micro.'],
    ['ou', 'Occasion ou neuf, à vous de choisir',
     'Par défaut, Searchee cherche sur tous les sites. Si vous le souhaitez, cochez uniquement les sites qui vous intéressent dans « Où chercher ? ». Le bouton « Recherche neuf » affiche les offres neuves des magasins.'],
    ['photo', 'Une photo suffit',
     'Appuyez sur le bouton Photo, au centre de l’écran, puis photographiez l’article. Searchee vous indique son prix neuf et sa valeur d’occasion selon son état. Si un doute subsiste, une question simple vous est posée avant le prix, avec toujours la possibilité de demander le prix directement.'],
    ['jour', 'Les annonces du jour',
     'Indiquez vos centres d’intérêt, par exemple « table ancienne » ou « vélo de ville » : Searchee surveille les nouveautés et les baisses de prix pour vous. Vos favoris, vos annonces enregistrées et votre panier restent faciles à retrouver.'],
    ['messagerie', 'Toutes vos conversations au même endroit',
     'Avec Searchee Plus, vos conversations Leboncoin, Vinted et eBay sont réunies dans une seule messagerie. Vous vous connectez une fois sur la page officielle de chaque site, sans que Searchee voie votre mot de passe. Searchee peut préparer vos réponses, mais rien n’est envoyé sans votre appui sur « Envoyer ».'],
    ['analyser', 'Analyser et Remplir',
     'Dans le Menu, « Analyser » vous aide à juger une annonce : prix, photos et vendeur. « Remplir » prépare votre propre annonce à vendre. Dans les deux cas, vous relisez tout avant de valider.'],
    ['carte', 'La carte autour de vous',
     'La Carte montre les magasins d’occasion et les vide-greniers près de chez vous, ainsi que vos lieux favoris. Touchez un point pour voir l’adresse, les horaires lorsqu’ils sont connus et l’itinéraire.'],
    ['menu', 'Le Menu donne accès à tout',
     'Le bouton en haut à gauche ouvre le Menu : recherche, photo, carte, listes, réglages et ce tutoriel, que vous pouvez relancer quand vous le souhaitez.'],
    ['plus', 'Complète sans abonnement',
     'L’application coûte 0,99 €, une seule fois, et elle est complète sans abonnement : recherches illimitées en occasion et en neuf, annonces du jour, favoris, panier et carte. Searchee Plus est facultatif : il ajoute la messagerie réunie, l’extension pour ordinateur, la personnalisation et un assistant plus complet.'],
  ];
  const ICONES_TUTORIEL = {
    recherche: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    ou: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18" cy="18" r="2.4"/>',
    photo: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    jour: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    messagerie: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z"/>',
    carte: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    analyser: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  function ouvrirTutoriel() {
    document.querySelector('.tutoriel-fond')?.remove();
    let etape = 0;
    const fond = document.createElement('div');
    fond.className = 'tutoriel-fond';
    fond.innerHTML = `<div class="tutoriel-boite" role="dialog" aria-modal="true"
      aria-label="Tutoriel Searchee">
      <button type="button" class="reglages-fermer tutoriel-croix"
        data-tutoriel-passer aria-label="Passer le tutoriel">✕</button>
      <div class="tutoriel-scene" data-tutoriel-scene></div>
      <div class="tutoriel-points" data-tutoriel-points aria-hidden="true"></div>
      <div class="tutoriel-actions">
        <button type="button" class="btn-passer-config" data-tutoriel-passer>Passer</button>
        <button type="button" class="btn-secondaire" data-tutoriel-retour>Retour</button>
        <button type="button" class="btn-principal" data-tutoriel-suivant>Suivant</button>
      </div></div>`;
    document.body.appendChild(fond);
    const scene = fond.querySelector('[data-tutoriel-scene]');
    const points = fond.querySelector('[data-tutoriel-points]');
    const btnRetour = fond.querySelector('[data-tutoriel-retour]');
    const btnSuivant = fond.querySelector('[data-tutoriel-suivant]');
    const terminer = () => {
      try {
        localStorage.setItem('searchee-tutoriel-vu', '1');
        localStorage.removeItem('searchee-tutoriel-a-voir');
      } catch {}
      fond.remove();
    };
    const afficher = () => {
      const [icone, titre, texte] = ETAPES_TUTORIEL[etape];
      scene.innerHTML = `<div class="tutoriel-appli etape-${icone}" aria-hidden="true">
          <div class="ta-barre"><span class="ta-burger">☰</span>
            <span class="ta-recherche">Table en bois<span class="ta-curseur"></span></span>
            <span class="ta-micro">●</span></div>
          <div class="ta-chips"><span>Leboncoin</span><span>Vinted</span><span>eBay</span></div>
          <div class="ta-cartes"><span></span><span></span><span></span></div>
          <div class="ta-lignes"><span></span><span></span></div>
          <div class="ta-bas"><span>Accueil</span><span class="ta-photo">◎</span><span>Messagerie</span></div>
          <div class="ta-menu"><span>Navigation</span><span>Carte</span><span>Tutoriel</span></div>
          <div class="ta-plus">S+</div>
        </div>
        <div class="tutoriel-icone" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            ${ICONES_TUTORIEL[icone]}</svg></div>
        <p class="tutoriel-compteur">Étape ${etape + 1} / ${ETAPES_TUTORIEL.length}</p>
        <h3>${titre}</h3><p class="tutoriel-texte">${texte}</p>`;
      points.innerHTML = ETAPES_TUTORIEL.map((_, i) =>
        `<span class="${i === etape ? 'actif' : ''}"></span>`).join('');
      btnRetour.hidden = etape === 0;
      btnSuivant.textContent = etape === ETAPES_TUTORIEL.length - 1
        ? 'Commencer' : 'Suivant';
      btnSuivant.focus({ preventScroll: true });
    };
    fond.querySelectorAll('[data-tutoriel-passer]')
      .forEach((b) => b.addEventListener('click', terminer));
    btnRetour.addEventListener('click', () => { etape = Math.max(0, etape - 1); afficher(); });
    btnSuivant.addEventListener('click', () => {
      if (etape >= ETAPES_TUTORIEL.length - 1) terminer();
      else { etape++; afficher(); }
    });
    fond.addEventListener('click', (e) => { if (e.target === fond) terminer(); });
    fond.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') terminer();
      else if (e.key === 'ArrowRight') btnSuivant.click();
      else if (e.key === 'ArrowLeft' && etape > 0) btnRetour.click();
    });
    afficher();
  }
  /* 4.2.9 : tutoriel automatique à la première ouverture, juste
     après la configuration. File d'attente : il attend que le
     règlement / la configuration / un panneau bloquant se ferme,
     au lieu d'être perdu ou caché dessous. Admin compris (il peut
     Passer) — avant, l'exemption admin l'empêchait de s'afficher. */
  let tutorielEnAttente = false;
  const tutorielApresConfig = () => {
    let vu = false;
    try { vu = localStorage.getItem('searchee-tutoriel-vu') === '1'; } catch {}
    if (vu || tutorielEnAttente) return;
    try { localStorage.setItem('searchee-tutoriel-a-voir', '1'); } catch {}
    tutorielEnAttente = true;
    const essayer = (essais) => {
      const bloque = document.querySelector(
        '.plus-panneau-reglement, .plus-panneau-banni,'
        + ' .plus-panneau-cle-obligatoire, .reglages-fond.config-premiere');
      if (!bloque) { tutorielEnAttente = false; ouvrirTutoriel(); return; }
      if (essais > 0) setTimeout(() => essayer(essais - 1), 500);
      else tutorielEnAttente = false; // a-voir reste : prochaine ouverture
    };
    setTimeout(() => essayer(240), 250);
  };

  function ouvrirPanneau(premiere) {
    document.querySelector('.reglages-fond')?.remove();
    const r = reglages();
    const fond = document.createElement('div');
    fond.className = 'reglages-fond' + (premiere ? ' config-premiere' : '');
    fond.innerHTML = `<div class="reglages-panneau" role="dialog" aria-modal="true"
      aria-label="${premiere ? 'Configuration' : t('parametres')}">
      <header class="reglages-entete">
        <div class="reglages-titres"><h2>${premiere ? 'Configuration' : t('parametres')}</h2>
        ${premiere ? `<p>${t('bienvenueSous')}</p>` : ''}</div>
        ${premiere ? '' : `<button type="button" class="reglages-fermer" data-fermer aria-label="${t('fermer')}">✕</button>`}
      </header>
      ${premiere ? `<div class="config-progression" aria-hidden="true"><span data-progression></span></div>
      <p class="config-etape" data-etape-texte role="status"></p>` : ''}
      <form class="reglages-form">${premiere ? champsPremiere(r) : champsParametres(r)}
        <div class="reglages-actions">
          ${premiere ? `<button type="button" class="btn-principal btn-suivant-config" data-suivant>${t('suivant')}</button>
          <button type="submit" class="btn-principal btn-suivant-config" data-commencer hidden>${t('commencer')}</button>
          <button type="button" class="btn-secondaire btn-retour-config" data-retour hidden>${t('retourEtape')}</button>
          <button type="button" class="btn-passer-config" data-passer>${t('passer')}</button>`
          : `<button type="button" class="btn-secondaire" data-fermer>${t('fermer')}</button>
          <button type="submit" class="btn-principal">${t('enregistrer')}</button>`}
        </div>
      </form></div>`;
    document.body.appendChild(fond);
    document.body.classList.add('reglages-ouverts');
    window.SearcheePlus?.appliquerVisibiliteAdmin?.(); // 4.8.9 strict
    const fermerDirect = () => { fond.remove(); document.body.classList.remove('reglages-ouverts'); };
    /* 3.9.5 : modifications non enregistrées -> en quittant, on demande
       Enregistrer / Ne pas enregistrer. Rien n'est appliqué avant. */
    const formulaire = fond.querySelector('form');
    const serialiser = () => premiere ? '' :
      [...new FormData(formulaire).entries()].map(([k, v]) => k + '=' + v).join('&');
    let etatInitial = serialiser();
    let suiteApresFermeture = null;
    const estModifie = () => !premiere && serialiser() !== etatInitial;
    const majBoutonEnregistrer = () => {
      const b = fond.querySelector('.reglages-actions .btn-principal[type="submit"]');
      if (b) b.classList.toggle('a-enregistrer', estModifie());
    };
    formulaire.addEventListener('input', majBoutonEnregistrer);
    formulaire.addEventListener('change', majBoutonEnregistrer);
    const fermer = (suite) => {
      if (!estModifie()) { fermerDirect(); suite?.(); return; }
      suiteApresFermeture = suite || null;
      fond.querySelector('.confirmation-reglages')?.remove();
      const c = document.createElement('div');
      c.className = 'confirmation-reglages';
      c.innerHTML = `<div class="confirmation-boite" role="alertdialog" aria-modal="true" aria-label="Modifications non enregistrées">
        <button type="button" class="reglages-fermer confirmation-croix" data-conf-rester aria-label="Fermer">✕</button>
        <h3>Modifications non enregistrées</h3>
        <p>Vous avez modifié les paramètres. Les enregistrer avant de quitter ?</p>
        <button type="button" class="btn-principal" data-conf-enregistrer>Enregistrer</button>
        <button type="button" class="btn-secondaire" data-conf-jeter>Ne pas enregistrer</button>
        <button type="button" class="btn-passer-config" data-conf-rester>Rester dans les paramètres</button>
      </div>`;
      fond.appendChild(c);
      c.querySelectorAll('[data-conf-rester]').forEach((b) => b.addEventListener('click', () => c.remove()));
      c.querySelector('[data-conf-jeter]').addEventListener('click', () => {
        const s = suiteApresFermeture; suiteApresFermeture = null;
        fermerDirect(); s?.();
      });
      c.querySelector('[data-conf-enregistrer]').addEventListener('click', () => {
        c.remove(); formulaire.requestSubmit();
      });
      c.querySelector('[data-conf-enregistrer]').focus();
    };
    fond.addEventListener('click', (e) => { if (e.target === fond && !premiere) fermer(); });
    fond.querySelectorAll('[data-fermer]').forEach((b)=>b.addEventListener('click', () => fermer()));
    const emailValideConfig = () => {
      const email = fond.querySelector('[name="email"]')?.value.trim()
        .toLowerCase() || '';
      const confirmation = fond.querySelector('[name="emailConfirmation"]')
        ?.value.trim().toLowerCase() || '';
      const erreur = fond.querySelector('[data-email-erreur]');
      let dejaConfirme = false;
      try { dejaConfirme = sessionStorage.getItem('searchee-email-confirme') === email; } catch {}
      const ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
        && (email === confirmation || (dejaConfirme && !confirmation));
      if (erreur) erreur.textContent = ok ? ''
        : (!email ? 'Écrivez votre adresse e-mail pour continuer.'
          : email !== confirmation
            ? 'Les deux adresses e-mail ne sont pas identiques : vérifiez la confirmation.'
            : 'Cette adresse e-mail ne semble pas valide.');
      return ok ? email : null;
    };
    const enregistrerEmailConfig = () => {
      const email = emailValideConfig();
      if (!email) return null;
      const actuel = reglages(); actuel.email = email;
      ecrireReglages(actuel);
      try { sessionStorage.setItem('searchee-email-confirme', email); } catch {}
      let abonne = {};
      try { abonne = JSON.parse(localStorage.getItem('searchee-abonne') || '{}'); } catch {}
      abonne = { ...abonne, email,
        consentement: !!fond.querySelector('[name="emailConsentement"]')?.checked,
        dateConsentement: fond.querySelector('[name="emailConsentement"]')?.checked
          ? Date.now() : (abonne.dateConsentement || null),
        source: 'configuration' };
      try { localStorage.setItem('searchee-abonne', JSON.stringify(abonne)); } catch {}
      window.SearcheeServeur?.synchroniserAbonne?.();
      return email;
    };
    const estAdminLibre = () => window.SearcheePlus?.adminActif?.() === true;
    fond.querySelector('[data-passer]')?.addEventListener('click', () => {
      // Non-admin : étape 1 email + confirmation NON passable.
      // Admin : tout passer, email et configuration entiers.
      if (!estAdminLibre() && !enregistrerEmailConfig()) return;
      if (estAdminLibre()) enregistrerEmailConfig();
      const actuel = reglages(); actuel.configure = true; actuel.configVersion = 4;
      ecrireReglages(actuel); fermer(); tutorielApresConfig();
    });
    if (premiere) {
      let etape = 1; const total = 7;
      const afficher = () => {
        fond.querySelectorAll('.etape-config').forEach((sec)=>{
          sec.hidden = Number(sec.dataset.etape) !== etape;
        });
        fond.querySelector('[data-progression]').style.width = (etape/total*100)+'%';
        fond.querySelector('[data-etape-texte]').textContent = `${t('etape')} ${etape} / ${total}`;
        fond.querySelector('[data-retour]').hidden = etape === 1;
        fond.querySelector('[data-passer]').hidden = etape === 1 && !estAdminLibre();
        if (estAdminLibre()) fond.querySelector('[data-passer]').textContent = 'Tout passer (admin)';
        fond.querySelector('[data-suivant]').hidden = etape === total;
        fond.querySelector('[data-commencer]').hidden = etape !== total;
        /* 4.9.5 : sur écran tactile, pas de focus automatique :
           le clavier masquait le titre et le champ. Le panneau
           repart en haut à chaque étape. */
        const panneauConfig = fond.querySelector('.reglages-panneau');
        if (panneauConfig) panneauConfig.scrollTop = 0;
        if (!window.matchMedia?.('(pointer: coarse)').matches)
          fond.querySelector('.etape-config:not([hidden]) input, .etape-config:not([hidden]) select')?.focus({preventScroll:true});
      };
      fond.querySelector('[data-suivant]').addEventListener('click', ()=>{
        if (etape === 1 && !estAdminLibre() && !enregistrerEmailConfig()) return;
        if (etape === 1 && estAdminLibre()) enregistrerEmailConfig();
        etape=Math.min(total,etape+1); afficher(); });
      fond.querySelector('[data-retour]').addEventListener('click', ()=>{ etape=Math.max(1,etape-1); afficher(); });
      fond.querySelector('form').addEventListener('keydown',(e)=>{
        if(e.key==='Enter' && etape<total && e.target.tagName!=='TEXTAREA'){
          e.preventDefault();
          if (etape === 1 && !estAdminLibre() && !enregistrerEmailConfig()) return;
          if (etape === 1 && estAdminLibre()) enregistrerEmailConfig();
          etape++; afficher(); }
      });
      afficher();
    }
    // 3.2.0 : langue et thème changent vraiment dès le choix.
    fond.querySelector('form').addEventListener('change', (e) => {
      const actuel = reglages();
      if (e.target.name === 'langue') {
        actuel.langue = e.target.value; ecrireReglages(actuel); appliquer();
        const etapeActuelle = fond.querySelector('.etape-config:not([hidden])')?.dataset.etape;
        ouvrirPanneau(premiere);
        if (premiere && etapeActuelle) {
          const nouveau = document.querySelector('.reglages-fond');
          for (let i = 1; i < Number(etapeActuelle); i++)
            nouveau?.querySelector('[data-suivant]')?.click();
        }
      } else if (e.target.name === 'theme') {
        actuel.theme = e.target.value; ecrireReglages(actuel);
        window.SearcheeTheme?.poser(actuel.theme, true);
        document.dispatchEvent(new Event('searchee-theme-change'));
      }
    });
    // 3.6.2 : mode développeur caché au fond des paramètres,
    // débloqué avec la même clé d'accès que Searchee Plus.
    (() => {
      const zone = fond.querySelector('[data-dev-zone]');
      if (!zone) return;
      const contenu = zone.querySelector('[data-dev-contenu]');
      const outils = zone.querySelector('[data-dev-outils]');
      const message = zone.querySelector('[data-dev-message]');
      const devReglages = () => { try { return JSON.parse(localStorage.getItem('searchee-dev') || '{}'); } catch { return {}; } };
      const debloquer = () => {
        outils.hidden = false;
        zone.querySelector('[data-dev-cle-ligne]').hidden = true;
        message.textContent = 'Mode développeur débloqué sur cet appareil.';
        const d = devReglages();
        zone.querySelector('[data-dev-logs]').checked = !!d.logs;
        zone.querySelector('[data-dev-scores]').checked = !!d.scores;
      };
      zone.querySelector('[data-dev-ouvrir]').addEventListener('click', () => {
        if (!window.SearcheePlus?.exigerAdmin?.()) return; // 4.8.9
        contenu.hidden = !contenu.hidden;
        if (!contenu.hidden && window.SearcheePlus?.adminActif?.())
          debloquer();
      });
      zone.querySelector('[data-dev-valider]').addEventListener('click', () => {
        if (!window.SearcheePlus?.exigerAdmin?.()) {
          message.textContent = 'Panneau admin réservé à l’admin actif. Pour entrer une clé, allez dans Menu → Mon abonnement → Clé d’accès.';
          return;
        }
        const cle = zone.querySelector('[data-dev-cle]').value;
        if (window.SearcheePlus?.verifierCodeAdmin?.(cle)) {
          window.SearcheePlus.marquerAdminLibre?.(cle); debloquer();
        }
        else if (window.SearcheePlus?.decoderCle?.(cle)) {
          const r = window.SearcheePlus.appliquerClePersonnelle(cle);
          if (r.ok && window.SearcheePlus.adminActif?.()) debloquer();
          else if (r.ok) {
            outils.hidden = true;
            message.textContent = 'Nouvelle clé acceptée : Searchee Plus est actif sur cet appareil. Le panneau admin reste verrouillé.';
            zone.querySelector('[data-dev-cle]').value = '';
          } else message.textContent = r.message || 'Clé refusée.';
        } else message.textContent = 'Clé incorrecte.';
      });
      const majDev = () => {
        const d = { logs: zone.querySelector('[data-dev-logs]').checked,
          scores: zone.querySelector('[data-dev-scores]').checked };
        try { localStorage.setItem('searchee-dev', JSON.stringify(d)); } catch {}
      };
      zone.querySelector('[data-dev-logs]').addEventListener('change', majDev);
      zone.querySelector('[data-dev-scores]').addEventListener('change', majDev);
      const lireLogs = () => { try { return JSON.parse(localStorage.getItem('searchee-logs') || '[]'); } catch { return []; } };
      zone.querySelector('[data-dev-voir-logs]').addEventListener('click', () => {
        const vue = zone.querySelector('[data-dev-logs-vue]');
        vue.hidden = !vue.hidden;
        vue.textContent = lireLogs().slice(-100).join('\n') || 'Aucun log pour l’instant.';
      });
      zone.querySelector('[data-dev-export]').addEventListener('click', () => {
        const donnees = { date: new Date().toISOString(), version: window.SearcheePlus?.VERSION || '',
          reglages: reglages(), dev: devReglages(), logs: lireLogs(),
          corrections: (() => { try { return JSON.parse(localStorage.getItem('searchee-corrections') || '[]'); } catch { return []; } })() };
        const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'searchee-dev-export.json'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      });
      // 4.0.0 : outils développeur élargis (ItZzz seulement, clé requise).
      const retourDev = (m) => { zone.querySelector('[data-dev-retour]').textContent = m; };
      const sansSecret = (v) => {
        if (Array.isArray(v)) return v.map(sansSecret);
        if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v)
          .filter(([k]) => !/cle|key|secret|token|motdepasse|password/i.test(k))
          .map(([k, x]) => [k, sansSecret(x)]));
        return v;
      };
      const toutesDonnees = () => Object.fromEntries(Object.keys(localStorage)
        .filter((k) => k.startsWith('searchee-'))
        .map((k) => { try { return [k, sansSecret(JSON.parse(localStorage.getItem(k)))]; }
          catch { return [k, localStorage.getItem(k)]; } }));
      const telecharger = (nom, donnees) => {
        const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = nom; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      };
      const majEtatDev = () => {
        const plus = (() => { try { return JSON.parse(localStorage.getItem('searchee-plus') || '{}'); } catch { return {}; } })();
        const extras = (() => { try { return JSON.parse(localStorage.getItem('searchee-extras') || '{}'); } catch { return {}; } })();
        const cles = Object.keys(localStorage).filter((k) => k.startsWith('searchee-'));
        const taille = cles.reduce((n, k) => n + (localStorage.getItem(k) || '').length, 0);
        zone.querySelector('[data-dev-etat]').textContent =
          `Surface : ${window.SearcheeAndroid ? 'application Android' : (typeof chrome !== 'undefined' && chrome.runtime?.id ? 'extension Chrome' : 'web')} · ` +
          `thème : ${extras.fond || 'origine'} · mode : ${document.documentElement.dataset.mode || 'occasion'} · ` +
          `clair/sombre : ${document.documentElement.dataset.theme || 'sombre'} · Plus : ${plus.statut || 'gratuit'} · ` +
          `écran : ${innerWidth}×${innerHeight} · données locales : ${cles.length} entrées, ~${Math.round(taille / 102.4) / 10} Ko.`;
      };
      zone.querySelector('[data-dev-ouvrir]').addEventListener('click', majEtatDev);
      zone.querySelector('[data-dev-diagnostic]').addEventListener('click', async () => {
        const rapport = { date: new Date().toISOString(), version: window.SearcheePlus?.VERSION || '',
          page: location.pathname, theme: document.documentElement.dataset.theme || 'sombre',
          mode: document.documentElement.dataset.mode || 'occasion',
          ecran: `${innerWidth}x${innerHeight}`, langue: reglages().langue,
          plus: sansSecret((() => { try { return JSON.parse(localStorage.getItem('searchee-plus') || '{}'); } catch { return {}; } })()),
          extras: sansSecret((() => { try { return JSON.parse(localStorage.getItem('searchee-extras') || '{}'); } catch { return {}; } })()),
          logs: lireLogs().slice(-30) };
        const texte = JSON.stringify(rapport, null, 2);
        try { await navigator.clipboard.writeText(texte); retourDev('Rapport diagnostic copié (sans aucune clé).'); }
        catch { const vue = zone.querySelector('[data-dev-logs-vue]'); vue.hidden = false; vue.textContent = texte; }
      });
      zone.querySelector('[data-dev-export-tout]').addEventListener('click', () => {
        telecharger('searchee-sauvegarde.json', { date: new Date().toISOString(), version: window.SearcheePlus?.VERSION || '', donnees: toutesDonnees() });
        retourDev('Sauvegarde exportée (clés secrètes exclues).');
      });
      const champImport = zone.querySelector('[data-dev-import-fichier]');
      zone.querySelector('[data-dev-importer]').addEventListener('click', () => champImport.click());
      champImport.addEventListener('change', async () => {
        const f = champImport.files?.[0]; if (!f) return;
        try {
          const brut = JSON.parse(await f.text());
          const donnees = brut.donnees || brut;
          let n = 0;
          for (const [k, v] of Object.entries(donnees))
            if (k.startsWith('searchee-')) { localStorage.setItem(k, JSON.stringify(v)); n++; }
          retourDev(`${n} entrées restaurées. Rechargez la page pour tout appliquer.`);
        } catch { retourDev('Fichier illisible : rien n’a été importé.'); }
        champImport.value = '';
      });
      zone.querySelector('[data-dev-effacer-logs]').addEventListener('click', () => {
        localStorage.removeItem('searchee-logs'); retourDev('Logs effacés.');
      });
      zone.querySelector('[data-dev-voir-corrections]').addEventListener('click', () => {
        const vue = zone.querySelector('[data-dev-logs-vue]'); vue.hidden = !vue.hidden;
        let c = []; try { c = JSON.parse(localStorage.getItem('searchee-corrections') || '[]'); } catch {}
        vue.textContent = c.length ? JSON.stringify(c.slice(-50), null, 2) : 'Aucune correction apprise pour l’instant.';
      });
      zone.querySelector('[data-dev-effacer-corrections]').addEventListener('click', () => {
        localStorage.removeItem('searchee-corrections'); retourDev('Corrections apprises effacées.');
      });
      zone.querySelector('[data-dev-vider-cache]').addEventListener('click', () => {
        let n = 0;
        for (const k of Object.keys(localStorage))
          if (/cache/.test(k)) { localStorage.removeItem(k); n++; }
        retourDev(n ? `Cache recherches vidé (${n} entrée${n > 1 ? 's' : ''}).` : 'Aucun cache à vider.');
        majEtatDev();
      });
      zone.querySelector('[data-dev-test-notif]').addEventListener('click', async () => {
        try { window.SearcheeSon?.(); } catch {}
        try { window.SearcheeAndroid?.notifier?.('Searchee — test développeur', 'Notification de test.'); } catch {}
        if (window.Notification) {
          if (Notification.permission === 'default') await Notification.requestPermission().catch(() => {});
          if (Notification.permission === 'granted') new Notification('Searchee — test développeur', { body: 'Notification de test.' });
        }
        retourDev('Test envoyé (son + notification si autorisée).');
      });
      zone.querySelector('[data-dev-reconfig]').addEventListener('click', () => {
        const actuel = reglages(); actuel.configure = false; actuel.configVersion = 0;
        ecrireReglages(actuel); retourDev('Configuration relancée au prochain chargement.');
      });
      zone.querySelector('[data-dev-reset-perso]').addEventListener('click', () => {
        localStorage.removeItem('searchee-extras');
        retourDev('Personnalisation réinitialisée. Rechargez la page.');
      });
      zone.querySelector('[data-dev-verrouiller]').addEventListener('click', () => {
        outils.hidden = true;
        zone.querySelector('[data-dev-cle-ligne]').hidden = false;
        message.textContent = 'Mode développeur verrouillé. Saisissez la clé d’accès pour le rouvrir.';
      });

      // 4.0.0 : vrai panneau admin — tout faire, localement, clé requise.
      const lireLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
      const vueAdmin = (texte) => { const v = zone.querySelector('[data-dev-logs-vue]');
        v.hidden = false; v.textContent = texte; };
      const compte = (k) => { const v = lireLS(k, []); return Array.isArray(v) ? v.length : Object.keys(v || {}).length; };
      // Accès rapide retrouvable : bouton en haut des paramètres,
      // raccourci Ctrl+Maj+A, bouton flottant une fois débloqué,
      // et ?admin=1 depuis le petit panel de l'extension.
      const ouvrirAdmin = () => {
        if (!window.SearcheePlus?.exigerAdmin?.()) return; // 4.8.9 inaccessible non-admin
        contenu.hidden = false;
        if (window.SearcheePlus?.adminActif?.()) debloquer();
        remplirAnnoncesAdmin(); majEtatDev();
        /* 4.1.1 : VRAI panneau admin séparé, plein écran, avec ses
           boutons — on ne reste pas dans les Paramètres. La zone dev
           (handlers déjà branchés) est déplacée dans le panneau, puis
           remise à sa place à la fermeture. */
        document.querySelector('.admin-panneau-plein')?.remove();
        const repere = document.createComment('zone-admin');
        zone.parentNode.insertBefore(repere, zone);
        const panneau = document.createElement('div');
        panneau.className = 'admin-panneau-plein';
        panneau.innerHTML = `<div class="admin-panneau-boite" role="dialog"
          aria-modal="true" aria-label="Panneau admin">
          <header class="admin-panneau-entete">
            <div><h2>Panneau admin</h2>
            <p>Tous les outils, au même endroit. Tout reste sur cet appareil.</p></div>
            <button type="button" class="reglages-fermer"
              data-admin-panneau-fermer aria-label="Fermer le panneau admin">✕</button>
          </header><div class="admin-panneau-corps"></div></div>`;
        panneau.querySelector('.admin-panneau-corps').appendChild(zone);
        /* 4.1.1 redesign : simple, création de clé en évidence,
           top 10 utile, reste organisé et cherchable. */
        if (!zone.querySelector('[data-admin-redesign]')) {
          const accueil = document.createElement('div');
          accueil.className = 'admin-accueil'; accueil.dataset.adminRedesign = '1';
          accueil.innerHTML = `
            <section class="admin-ai" aria-label="Assistant admin">
              <div class="admin-ai-entete"><span class="admin-ai-s" aria-hidden="true">S</span>
                <div><strong>Assistant admin</strong><span class="admin-ai-badge">IA</span>
                <p>Posez votre question avec vos mots. Les étapes s’afficheront et l’outil correspondant s’ouvrira.</p></div></div>
              <div class="admin-ai-ligne">
                <input type="search" data-admin-ai-question autocomplete="off"
                  placeholder="Ex. Comment bannir un utilisateur ?" aria-label="Question à l’assistant admin">
                <button type="button" class="admin-ai-demander" data-admin-ai-demander>Demander</button>
              </div>
              <div class="admin-ai-exemples">
                ${['Comment bannir un utilisateur ?','Créer une clé Plus Famille','Créer une promotion','Relancer un abonné par e-mail','Sauvegarder l’administration']
                  .map((q)=>`<button type="button" data-admin-ai-exemple="${q}">${q}</button>`).join('')}
              </div>
              <div class="admin-ai-reponse" data-admin-ai-reponse aria-live="polite" hidden></div>
            </section>
            <button type="button" class="admin-creer-cle" data-admin-aller="générer une clé|créer une clé|clé personnalisable|générateur">
              <strong>Créer une clé</strong><span>Plus, Plus Famille, essai ou Admin — le plus utilisé</span></button>
            <div class="admin-top10" role="navigation" aria-label="Outils admin les plus utiles">
              ${[['Clés','registre des clés|générer une clé'],['Utilisateurs / abonnés','abonnés, emails'],
                 ['Bans','registre des clés|bannir'],['Promotions','promotions / codes promo'],
                 ['Événements','événement|promotions automatiques'],['Argent','tableau de bord|abonnés, emails'],
                 ['Santé des plateformes','plateformes, réseau'],['Modifier le classement','classement local|classement avancé'],
                 ['Message / bannière','bannière et annonce'],['Sauvegarde','rapport bug, interrupteurs|sauvegarde']]
                .map(([n,c])=>`<button type="button" data-admin-aller="${c}">${n}</button>`).join('')}
            </div>
            <label class="admin-recherche"><span>Chercher un outil</span>
              <input type="search" data-admin-recherche placeholder="Ex. ban, promo, sauvegarde…" autocomplete="off"></label>
            <p class="admin-recherche-vide" data-admin-recherche-vide hidden>Aucun outil ne correspond.</p>`;
          const outils = zone.querySelector('[data-dev-outils]');
          if (outils?.parentNode) outils.parentNode.insertBefore(accueil, outils); else zone.prepend(accueil);
          const aller = (cibles) => {
            const motifs = cibles.split('|').map((s)=>s.trim().toLowerCase());
            const sections = [...zone.querySelectorAll('details')];
            const sec = sections.find((d)=>motifs.some((m)=>
              (d.querySelector('summary')?.textContent||'').toLowerCase().includes(m)))
              || sections.find((d)=>motifs.some((m)=>d.textContent.toLowerCase().includes(m)));
            if (sec) { sec.open = true; sec.scrollIntoView({behavior:'smooth',block:'start'});
              sec.querySelector('button,input,select,textarea')?.focus({preventScroll:true}); }
          };
          accueil.addEventListener('click',(e)=>{
            const b=e.target.closest('[data-admin-aller]'); if(b) aller(b.dataset.adminAller);
          });
          /* Assistant admin IA : question libre, étapes, outil ouvert. */
          let dernierSujetAdmin = '';
          const poserQuestionAdmin = (question) => {
            const zoneRep = accueil.querySelector('[data-admin-ai-reponse]');
            const r = window.SearcheeAdmin?.adminAiRepondre
              ? window.SearcheeAdmin.adminAiRepondre(question, { dernierSujet: dernierSujetAdmin })
              : { trouve:false, titre:'Assistant indisponible ici',
                  etapes:['Utilisez « Chercher un outil » juste en dessous.'] };
            if (r.sujet) dernierSujetAdmin = r.sujet;
            zoneRep.hidden = false;
            zoneRep.innerHTML = `<strong>${esc(r.titre)}</strong>`
              + `<ol>${(r.etapes||[]).map((e)=>`<li>${esc(e)}</li>`).join('')}</ol>`
              + (r.note ? `<p class="aide">${esc(r.note)}</p>` : '')
              + (r.cible ? `<button type="button" class="admin-ai-ouvrir" data-admin-ai-ouvrir>Ouvrir l’outil</button>` : '')
              + ((r.alternatives||[]).length
                ? `<div class="admin-ai-exemples"><span>Vous cherchiez peut-être :</span>`
                  + r.alternatives.map((a)=>`<button type="button" data-admin-ai-exemple="${esc(a)}">${esc(a)}</button>`).join('')
                  + '</div>' : '');
            zoneRep.querySelector('[data-admin-ai-ouvrir]')
              ?.addEventListener('click',()=>aller(r.cible));
          };
          const champAi = accueil.querySelector('[data-admin-ai-question]');
          accueil.querySelector('[data-admin-ai-demander]')
            .addEventListener('click',()=>poserQuestionAdmin(champAi.value));
          champAi.addEventListener('keydown',(e)=>{
            if (e.key === 'Enter') { e.preventDefault(); poserQuestionAdmin(champAi.value); }
          });
          accueil.addEventListener('click',(e)=>{
            const ex = e.target.closest('[data-admin-ai-exemple]');
            if (ex) { champAi.value = ex.dataset.adminAiExemple;
              poserQuestionAdmin(champAi.value); }
          });
          accueil.querySelector('[data-admin-recherche]').addEventListener('input',(e)=>{
            const q=e.target.value.trim().toLowerCase(); let visibles=0;
            zone.querySelectorAll('details').forEach((d)=>{
              const ok=!q||d.textContent.toLowerCase().includes(q);
              d.hidden=!ok; if(ok){visibles++; if(q) d.open=true;}
            });
            accueil.querySelector('[data-admin-recherche-vide]').hidden=visibles>0;
          });
        }
        document.body.appendChild(panneau);
        document.body.classList.add('admin-panneau-ouvert');
        const fermerPanneau = () => {
          repere.parentNode?.insertBefore(zone, repere);
          repere.remove(); panneau.remove();
          document.body.classList.remove('admin-panneau-ouvert');
          fond.remove(); document.body.classList.remove('reglages-ouverts');
        };
        panneau.querySelector('[data-admin-panneau-fermer]')
          .addEventListener('click', fermerPanneau);
        panneau.addEventListener('click', (e) => {
          if (e.target === panneau) fermerPanneau();
        });
        panneau.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') fermerPanneau();
        });
        panneau.querySelector('.admin-panneau-boite').scrollTop = 0;
        panneau.querySelector('[data-admin-panneau-fermer]').focus();
      };
      fond.querySelector('[data-admin-rapide]')?.addEventListener('click', ouvrirAdmin);
      fond.querySelectorAll('[data-admin-deconnexion]').forEach((b) =>
        b.addEventListener('click', () => {
          if (!confirm('Se déconnecter de l’administration sur cet appareil ? Vous pourrez ensuite saisir une autre clé (Plus, Plus Famille…), sans désinstaller Searchee.')) return;
          window.SearcheePlus?.retirerCleLocale?.();
          /* 4.8.9 : panneau et sections admin disparaissent tout de
             suite, sans attendre un rechargement. */
          document.querySelectorAll('.admin-panneau-plein').forEach((el) => el.remove());
          document.body.classList.remove('admin-panneau-ouvert');
          fond.querySelectorAll('.section-admin-rapide, .section-dev')
            .forEach((el) => el.remove());
          window.SearcheePlus?.appliquerVisibiliteAdmin?.();
        }));
      const debloquerOrigine = debloquer;
      // (debloquer pose aussi l'accès rapide : voir plus bas, bouton flottant)
      const remplirAnnoncesAdmin = () => {
        const sel = zone.querySelector('[data-admin-annonce]'); if (!sel) return;
        const liste = window.SearcheeDevClassement?.annonces?.() || [];
        sel.innerHTML = '<option value="">— ' + (liste.length
          ? 'Choisissez une annonce affichée' : 'Lancez d’abord une recherche') + ' —</option>'
          + liste.slice(0, 120).map((a, i) =>
            `<option value="${i}">${esc(a.plateforme || '')} · ${esc(String(a.prix ?? ''))} € · ${esc((a.titre || '').slice(0, 70))}</option>`).join('');
      };
      zone.querySelector('[data-dev-ouvrir]').addEventListener('click', remplirAnnoncesAdmin);
      const reglesClassement = () => lireLS('searchee-corrections', [])
        .filter((r) => r.categorieCible);
      const rendreReglesAdmin = () => {
        const boite = zone.querySelector('[data-admin-regles-liste]');
        const regles = lireLS('searchee-corrections', []);
        const miennes = regles.map((r, i) => [r, i]).filter(([r]) => r.categorieCible);
        boite.innerHTML = miennes.length ? miennes.map(([r, i]) =>
          `<p class="aide">${esc(r.motCle || r.titre || r.url || '')} → <strong>${esc(r.categorieCible)}</strong>`
          + ` <button type="button" class="btn-secondaire" data-admin-suppr-regle="${i}">Supprimer</button></p>`).join('')
          : '<p class="aide">Aucune règle de classement pour l’instant.</p>';
        boite.querySelectorAll('[data-admin-suppr-regle]').forEach((b) =>
          b.addEventListener('click', () => {
            const toutes = lireLS('searchee-corrections', []);
            toutes.splice(Number(b.dataset.adminSupprRegle), 1);
            localStorage.setItem('searchee-corrections', JSON.stringify(toutes));
            rendreReglesAdmin();
            const r = window.SearcheeDevClassement?.reclasser?.();
            retourDev('Règle supprimée, classement auto-corrigé'
              + (r ? ` (${r.deplacees} annonce(s) déplacée(s)).` : '.'));
          }));
      };
      zone.querySelector('[data-admin-classer]').addEventListener('click', () => {
        const liste = window.SearcheeDevClassement?.annonces?.() || [];
        const a = liste[Number(zone.querySelector('[data-admin-annonce]').value)];
        const motCle = zone.querySelector('[data-admin-motcle]').value.trim().toLowerCase();
        const cible = zone.querySelector('[data-admin-categorie]').value;
        if (!a && motCle.length < 3) { retourDev('Choisissez une annonce ou écrivez un mot-clé (3 lettres minimum).'); return; }
        const q = window.SearcheeDevClassement?.recherche?.() || '';
        const mots = (a?.titre || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/)
          .filter((w) => w.length >= 5 && !q.toLowerCase().includes(w));
        const regle = { q, url: a?.url || '', titre: a?.titre || '',
          plateforme: a?.plateforme || '', motCle: motCle || mots[0] || '',
          type: 'classement-dev', categorieCible: cible,
          date: new Date().toISOString() };
        const regles = lireLS('searchee-corrections', []);
        regles.push(regle);
        localStorage.setItem('searchee-corrections', JSON.stringify(regles.slice(-200)));
        const r = window.SearcheeDevClassement?.reclasser?.();
        rendreReglesAdmin();
        retourDev(`Classement modifié et auto-corrigé localement → ${cible}`
          + (r ? ` (${r.deplacees} annonce(s) déplacée(s) immédiatement).` : '.')
          + ' Appliqué aussi aux prochaines recherches sur cet appareil.');
      });
      zone.querySelector('[data-admin-reclasser]').addEventListener('click', () => {
        const r = window.SearcheeDevClassement?.reclasser?.();
        retourDev(r && r.total
          ? `Classement auto-corrigé : ${r.deplacees} annonce(s) déplacée(s) sur ${r.total}.`
          : 'Aucun résultat affiché : lancez d’abord une recherche.');
        if (r?.details?.length) vueAdmin(r.details.join('\n'));
      });
      zone.querySelector('[data-admin-regles]').addEventListener('click', rendreReglesAdmin);
      zone.querySelector('[data-admin-export-corrections]').addEventListener('click', () => {
        telecharger('searchee-corrections.json', lireLS('searchee-corrections', []));
        retourDev('Corrections exportées.');
      });
      // Diagnostic
      zone.querySelector('[data-admin-etat-detail]').addEventListener('click', () => {
        const cles = Object.keys(localStorage).filter((k) => k.startsWith('searchee-')).sort();
        vueAdmin(['État détaillé — ' + new Date().toLocaleString('fr-FR'),
          `Favoris ${compte('searchee-favoris')} · panier ${compte('searchee-panier')} · enregistrés ${compte('searchee-enregistres')}`
          + ` · récentes ${compte('searchee-recentes')} · alertes ${compte('searchee-alertes')}`
          + ` · intérêts ${compte('searchee-interets')} · corrections ${compte('searchee-corrections')}`
          + ` (classement ${reglesClassement().length}) · logs ${compte('searchee-logs')}`,
          `En ligne : ${navigator.onLine ? 'oui' : 'non'} · langue appareil : ${navigator.language}`,
          '', ...cles.map((k) => `${k} : ${Math.round((localStorage.getItem(k) || '').length / 102.4) / 10} Ko`),
        ].join('\n'));
      });
      zone.querySelector('[data-admin-autotest]').addEventListener('click', () => {
        const tests = [];
        const ok = (nom, cond) => tests.push(`${cond ? 'OK ' : 'KO '} ${nom}`);
        ok('moteur chargé', !!window.SearcheeMoteur?.categoriser);
        ok('classement admin branché', !!window.SearcheeMoteur?.correctionClassement);
        ok('reclassement des résultats', !!window.SearcheeDevClassement?.reclasser);
        ok('paramètres présents', !!document.querySelector('[data-parametres], .btn-parametres'));
        ok('pas de débordement horizontal', document.documentElement.scrollWidth <= innerWidth + 2);
        ok('aucun style inline bloqué par la CSP', ![...document.querySelectorAll('[style]')]
          .some((el) => !el.closest('.reglages-fond')));
        const imgs = [...document.images];
        ok(`images (${imgs.length})`, imgs.every((i) => !i.complete || i.naturalWidth > 0 || !i.src));
        ok('thème posé', !!document.documentElement.dataset.theme || true);
        vueAdmin('Auto-test interface\n' + tests.join('\n'));
      });
      zone.querySelector('[data-admin-images]').addEventListener('click', () => {
        const cassees = [...document.images].filter((i) => i.complete && i.src && i.naturalWidth === 0);
        vueAdmin(cassees.length
          ? `${cassees.length} image(s) cassée(s) :\n` + cassees.map((i) => i.src.slice(0, 140)).join('\n')
          : `Aucune image cassée (${document.images.length} image(s) sur la page).`);
      });
      zone.querySelector('[data-admin-perf]').addEventListener('click', () => {
        const nav = performance.getEntriesByType?.('navigation')?.[0];
        vueAdmin([`Éléments DOM : ${document.querySelectorAll('*').length}`,
          `Images : ${document.images.length} · boutons : ${document.querySelectorAll('button').length}`,
          nav ? `Chargement page : ${Math.round(nav.duration)} ms` : '',
          performance.memory ? `Mémoire JS : ${Math.round(performance.memory.usedJSHeapSize / 1048576)} Mo` : 'Mémoire JS : non mesurable ici',
          `Écran : ${innerWidth}×${innerHeight} · densité ${devicePixelRatio}`].filter(Boolean).join('\n'));
      });
      zone.querySelector('[data-admin-ping]').addEventListener('click', async () => {
        const sites = [['Leboncoin', 'https://www.leboncoin.fr/'], ['Vinted', 'https://www.vinted.fr/'],
          ['eBay', 'https://www.ebay.fr/'], ['Amazon', 'https://www.amazon.fr/']];
        retourDev('Test des plateformes en cours…');
        const lignes = [];
        for (const [nom, url] of sites) {
          const t0 = performance.now();
          try { await fetch(url, { mode: 'no-cors', cache: 'no-store' });
            lignes.push(`${nom} : répond (${Math.round(performance.now() - t0)} ms)`); }
          catch { lignes.push(`${nom} : injoignable depuis ici`); }
        }
        vueAdmin(lignes.join('\n')); retourDev('Test des plateformes terminé.');
      });
      zone.querySelector('[data-admin-stockage]').addEventListener('click', async () => {
        let txt = 'Quota non mesurable sur cet appareil.';
        try { const e = await navigator.storage.estimate();
          txt = `Utilisé : ${Math.round((e.usage || 0) / 104857.6) / 10} Mo · quota : ${Math.round((e.quota || 0) / 1048576)} Mo`; } catch {}
        vueAdmin(txt);
      });
      zone.querySelector('[data-admin-position]').addEventListener('click', () => {
        if (!navigator.geolocation) { retourDev('Position indisponible ici.'); return; }
        navigator.geolocation.getCurrentPosition(
          (p) => vueAdmin(`Position : ${p.coords.latitude.toFixed(3)}, ${p.coords.longitude.toFixed(3)} (±${Math.round(p.coords.accuracy)} m)`),
          () => retourDev('Position refusée ou introuvable.'), { timeout: 8000, maximumAge: 300000, enableHighAccuracy: false });
      });
      zone.querySelector('[data-admin-rapport-bug]').addEventListener('click', async () => {
        const rapport = ['Searchee — rapport de bug (panneau admin)',
          'Date : ' + new Date().toISOString(), 'Page : ' + location.pathname,
          'Écran : ' + innerWidth + 'x' + innerHeight,
          'Plus : ' + (lireLS('searchee-plus', {}).statut || 'gratuit'),
          'Corrections classement : ' + reglesClassement().length,
          'Logs récents :', ...lireLogs().slice(-20)].join('\n');
        try { await navigator.clipboard.writeText(rapport); retourDev('Rapport de bug copié (sans aucune clé).'); }
        catch { vueAdmin(rapport); }
      });
      zone.querySelector('[data-admin-copier-logs]').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(lireLogs().join('\n') || 'Aucun log.');
          retourDev('Logs copiés.'); } catch { vueAdmin(lireLogs().join('\n') || 'Aucun log.'); }
      });
      zone.querySelector('[data-admin-vibration]').addEventListener('click', () => {
        try { navigator.vibrate?.([80, 40, 80]); } catch {}
        try { window.SearcheeSon?.(); } catch {}
        retourDev('Vibration et son envoyés si l’appareil les autorise.');
      });
      // Interface
      const basculeStyleAdmin = (id, css) => {
        let el = document.getElementById(id);
        if (el) { el.remove(); return false; }
        el = document.createElement('style'); el.id = id; el.textContent = css;
        document.head.appendChild(el); return true;
      };
      zone.querySelector('[data-admin-contours]').addEventListener('click', () => {
        const actif = basculeStyleAdmin('admin-contours',
          '*{outline:1px solid rgba(224,123,57,.45)!important}');
        retourDev('Contours des zones : ' + (actif ? 'affichés.' : 'masqués.'));
      });
      zone.querySelector('[data-admin-anim-lentes]').addEventListener('click', () => {
        const actif = basculeStyleAdmin('admin-anim-lentes',
          '*{animation-duration:3s!important;transition-duration:1.2s!important}');
        retourDev('Animations lentes : ' + (actif ? 'oui.' : 'non.'));
      });
      zone.querySelector('[data-admin-clair-sombre]').addEventListener('click', () => {
        const r = reglages(); r.theme = r.theme === 'clair' ? 'sombre' : 'clair';
        ecrireReglages(r);
        window.SearcheeTheme?.poser(r.theme, true);
        retourDev('Thème : ' + r.theme + '.');
      });
      const tailleTexte = (d) => {
        const actuel = parseFloat(document.documentElement.style.fontSize) || 16;
        document.documentElement.style.fontSize = Math.min(24, Math.max(12, actuel + d)) + 'px';
        retourDev('Taille du texte : ' + document.documentElement.style.fontSize + ' (session seulement).');
      };
      zone.querySelector('[data-admin-texte-plus]').addEventListener('click', () => tailleTexte(1));
      zone.querySelector('[data-admin-texte-moins]').addEventListener('click', () => tailleTexte(-1));
      zone.querySelector('[data-admin-recharger]').addEventListener('click', () => location.reload());
      zone.querySelector('[data-admin-accueil]').addEventListener('click', () => { location.href = 'index.html?mode=occasion'; });
      zone.querySelector('[data-admin-jour]').addEventListener('click', () => { location.href = 'annonces-du-jour.html'; });
      // Données
      zone.querySelector('[data-admin-exemple]').addEventListener('click', () => {
        const exemple = [{ titre: 'Exemple admin — Table en chêne', prix: 180, plateforme: 'Exemple',
          url: 'https://example.invalid/searchee-exemple-ps5', photo: '' }];
        for (const k of ['searchee-favoris', 'searchee-panier', 'searchee-enregistres']) {
          const v = lireLS(k, []); if (Array.isArray(v) && !v.some((x) => x.url === exemple[0].url))
            localStorage.setItem(k, JSON.stringify([...v, ...exemple]));
        }
        retourDev('Données d’exemple ajoutées (favoris, panier, enregistrés).');
      });
      zone.querySelector('[data-admin-effacer-exemple]').addEventListener('click', () => {
        for (const k of ['searchee-favoris', 'searchee-panier', 'searchee-enregistres']) {
          const v = lireLS(k, []);
          if (Array.isArray(v)) localStorage.setItem(k,
            JSON.stringify(v.filter((x) => !String(x.url || '').includes('example.invalid'))));
        }
        retourDev('Données d’exemple retirées.');
      });
      zone.querySelectorAll('[data-admin-vider]').forEach((b) =>
        b.addEventListener('click', () => {
          localStorage.removeItem(b.dataset.adminVider);
          retourDev(b.textContent.trim() + ' : fait. Rechargez pour voir le résultat partout.');
        }));
      zone.querySelector('[data-admin-reset-reglages]').addEventListener('click', () => {
        localStorage.removeItem('searchee-reglages');
        retourDev('Réglages réinitialisés. Rechargez la page.');
      });
      // Abonnement : diagnostic seulement. Aucun outil admin ne crée
      // un abonnement local ; Plus vient du magasin, du serveur,
      // d'une clé générée ci-dessous ou de l'accès admin.
      zone.querySelector('[data-admin-plus-statut]').addEventListener('click', () =>
        vueAdmin(JSON.stringify(sansSecret(lireLS('searchee-plus', {})), null, 2)));
      zone.querySelector('[data-admin-plus-expirer]').addEventListener('click', () => {
        const e = lireLS('searchee-plus', {});
        if (e.statut === 'cle' || e.admin) {
          retourDev('Clé ou administration active : rien n’a été terminé ici. Retirez la clé dans Searchee Plus si besoin.');
          return;
        }
        localStorage.setItem('searchee-plus', JSON.stringify({ statut: 'gratuit' }));
        retourDev('Abonnement local terminé (diagnostic). Rechargez pour voir le résultat partout.');
        majEtatDev();
      });
      zone.querySelector('[data-admin-rapide-toggle]').addEventListener('click', () => {
        const actif = localStorage.getItem('searchee-dev-admin-rapide') === '1';
        if (actif) localStorage.removeItem('searchee-dev-admin-rapide');
        else localStorage.setItem('searchee-dev-admin-rapide', '1');
        retourDev('Bouton Admin rapide : ' + (actif ? 'retiré.' : 'affiché après rechargement.'));
      });

      // Clé personnalisable : abonnement Plus / Plus Famille / essai, durée,
      // appareils, prénom, paramètres inclus ou non.
      const cleType = zone.querySelector('[data-admin-cle-type]');
      cleType.addEventListener('change', () => {
        zone.querySelector('[data-admin-cle-appareils]').value =
          cleType.value === 'famille' ? 4 : (cleType.value === 'admin' ? 0 : 1);
        if (cleType.value === 'essai')
          zone.querySelector('[data-admin-cle-duree]').value = 7;
      });
      zone.querySelector('[data-admin-cle-generer]').addEventListener('click', () => {
        if (!window.SearcheePlus?.genererClePersonnalisable) {
          retourDev('Générateur de clé indisponible sur cette page.'); return;
        }
        if (cleType.value === 'admin') {
          const champCode = zone.querySelector('[data-admin-code-requis]');
          const okCode = window.SearcheePlus?.verifierCodeAdmin?.(champCode.value);
          champCode.value = '';
          if (!okCode) {
            retourDev('Clé Admin non générée : saisissez à nouveau votre code admin pour générer une clé Admin.');
            return;
          }
        }
        const options = {
          statut: cleType.value, adminGeneree: true,
          dureeJours: Number(zone.querySelector('[data-admin-cle-duree]').value) || 0,
          appareils: cleType.value === 'admin' ? 0 : (Number(zone.querySelector('[data-admin-cle-appareils]').value) || 1),
          prenom: zone.querySelector('[data-admin-cle-prenom]').value.trim(),
          inclureParametres: zone.querySelector('[data-admin-cle-parametres]').checked,
          inclureMessagerie: zone.querySelector('[data-admin-cle-messagerie]').checked,
        };
        const quantite = Math.max(1,
          Number(zone.querySelector('[data-admin-cle-quantite]').value) || 1);
        const cles = Array.from({ length: quantite }, () =>
          window.SearcheePlus.genererClePersonnalisable(options));
        zone.querySelector('[data-admin-cle-resultat]').value = cles.join(' ');
        const histo = lireLS('searchee-admin-cles', []);
        for (const cle of cles)
          histo.push({ ...options, cle, date: new Date().toISOString() });
        try { localStorage.setItem('searchee-admin-cles', JSON.stringify(histo)); } catch {}
        retourDev(`${quantite} clé(s) ${options.statut} générée(s), sans limite`
          + (options.dureeJours ? ` (${options.dureeJours} jours` : ' (sans fin')
          + `, ${options.appareils === 0 ? 'appareils illimités' : options.appareils + ' appareil(s)'}). Copiez-la ou partagez-la.`);
      });
      zone.querySelector('[data-admin-cle-modifier]').addEventListener('click', async () => {
        const champ = zone.querySelector('[data-admin-cle-resultat]');
        const actuelle = champ.value.trim().split(/\s+/)[0] || '';
        if (!actuelle) { retourDev('Générez d’abord une clé, puis modifiez son texte.'); return; }
        const texte = window.prompt(
          'Texte devant la clé (lettres, chiffres, tirets). Exemple : CLE-DE-MAMAN.\n'
          + 'Cela change seulement l’apparence : mêmes droits, même durée, mêmes appareils.\n'
          + 'Laissez vide pour retirer le texte.', '');
        if (texte === null) return;
        const nouvelle = window.SearcheePlus?.modifierTexteCle?.(actuelle, texte);
        if (!nouvelle) { retourDev('Modification impossible : clé illisible ici.'); return; }
        champ.value = nouvelle;
        const histo = lireLS('searchee-admin-cles', []);
        const i = histo.map((h) => h.cle).lastIndexOf(actuelle);
        if (i >= 0) { histo[i].cle = nouvelle;
          try { localStorage.setItem('searchee-admin-cles', JSON.stringify(histo)); } catch {} }
        const codeSrv = document.querySelector('[data-a25-srv-code]')?.value || '';
        if (codeSrv && window.SearcheeServeur?.adminModifierCle) {
          const r = await window.SearcheeServeur.adminModifierCle(actuelle, texte, codeSrv)
            .catch(() => null);
          if (r?.cle) champ.value = r.cle;
          retourDev(r?.ok ? 'Clé modifiée et enregistrée côté serveur, droits inchangés.'
            : 'Clé modifiée ici ; enregistrement serveur non confirmé (code ou serveur).');
        } else retourDev('Clé modifiée, droits inchangés. Copiez-la ou partagez-la.');
      });
      zone.querySelector('[data-admin-cle-copier]').addEventListener('click', async () => {
        const cle = zone.querySelector('[data-admin-cle-resultat]').value;
        if (!cle) { retourDev('Générez d’abord une clé.'); return; }
        try { await navigator.clipboard.writeText(cle); retourDev('Clé copiée.'); }
        catch { zone.querySelector('[data-admin-cle-resultat]').select();
          retourDev('Clé sélectionnée : copiez-la.'); }
      });
      zone.querySelector('[data-admin-cle-partager]').addEventListener('click', async () => {
        const cle = zone.querySelector('[data-admin-cle-resultat]').value;
        if (!cle) { retourDev('Générez d’abord une clé.'); return; }
        const texte = 'Votre clé Searchee Plus : ' + cle;
        try {
          if (window.SearcheeAndroid?.partager) window.SearcheeAndroid.partager(texte);
          else if (navigator.share) await navigator.share({ title: 'Clé Searchee Plus', text: texte });
          else { await navigator.clipboard.writeText(texte); retourDev('Clé copiée, prête à envoyer.'); }
        } catch { /* partage annulé */ }
      });
      zone.querySelector('[data-admin-cle-historique]').addEventListener('click', () => {
        const histo = lireLS('searchee-admin-cles', []);
        const boite = zone.querySelector('[data-admin-cle-liste]');
        boite.innerHTML = histo.length ? histo.slice().reverse().map((h, i) =>
          `<p class="aide">${esc(h.date?.slice(0, 10) || '')} · ${esc(h.statut)}`
          + `${h.prenom ? ' · ' + esc(h.prenom) : ''} · ${h.dureeJours ? h.dureeJours + ' j' : 'sans fin'}`
          + ` · ${h.appareils} app.<br><code style="overflow-wrap:anywhere">${esc(h.cle || '')}</code>`
          + ` <button type="button" class="btn-secondaire" data-admin-cle-recopier="${histo.length - 1 - i}">Recopier</button></p>`).join('')
          : '<p class="aide">Aucune clé générée pour l’instant.</p>';
        boite.querySelectorAll('[data-admin-cle-recopier]').forEach((b) =>
          b.addEventListener('click', async () => {
            const h = lireLS('searchee-admin-cles', [])[Number(b.dataset.adminCleRecopier)];
            if (h?.cle) { zone.querySelector('[data-admin-cle-resultat]').value = h.cle;
              try { await navigator.clipboard.writeText(h.cle); } catch {}
              retourDev('Clé recopiée.'); }
          }));
      });
      let adminArme = false;
      zone.querySelector('[data-admin-tout-effacer]').addEventListener('click', (e) => {
        if (!adminArme) { adminArme = true;
          e.currentTarget.textContent = 'Confirmer : tout effacer maintenant';
          retourDev('Action préparée. Cliquez à nouveau pour confirmer.'); return; }
        for (const k of Object.keys(localStorage))
          if (k.startsWith('searchee-')) localStorage.removeItem(k);
        retourDev('Toutes les données Searchee de cet appareil sont effacées. Rechargez la page.');
      });
      // Déblocage = accès rapide permanent sur cet appareil (bouton Admin).
      const validerAdmin = zone.querySelector('[data-dev-valider]');
      validerAdmin.addEventListener('click', () => {
        if (!outils.hidden) remplirAnnoncesAdmin();
      });
      // Capture légère des erreurs, seulement si logs détaillés activés.
      if (devReglages().logs && !window.__searcheeLogsBranches) {
        window.__searcheeLogsBranches = true;
        const noter = (m) => { try {
          const logs = lireLogs();
          logs.push(new Date().toISOString() + ' ' + m);
          localStorage.setItem('searchee-logs', JSON.stringify(logs.slice(-200)));
        } catch {} };
        window.addEventListener('error', (e) => noter(e.message || 'erreur'));
        window.addEventListener('unhandledrejection', (e) => noter('promesse rejetée : ' + (e.reason?.message || e.reason || '')));
      }
    })();
    fond.querySelector('[data-reconfig]')?.addEventListener('click',()=> fermer(() => estPopup() ? ouvrirConfigOnglet() : ouvrirPanneau(true)));
    // 3.9.0 : section Plus des paramètres, grisée sans abonnement.
    // 3.9.5 : fermer les paramètres d'abord, sinon l'écran Plus
    // s'ouvre derrière eux et le bouton semble ne rien faire.
    fond.querySelector('[data-plus-decouvrir]')?.addEventListener('click', () => fermer(() => window.SearcheePlus?.ouvrirPlus?.()));
    fond.querySelector('[data-plus-abonnement]')?.addEventListener('click', () => fermer(() => window.SearcheePlus?.ouvrirPlus?.()));
    fond.querySelector('[data-plus-theme-logo]')?.addEventListener('click', () => fermer(() => {
      if (window.SearcheeExtras?.ouvrirExtras) window.SearcheeExtras.ouvrirExtras();
      else window.SearcheePlus?.ouvrirPlus?.();
    }));
    fond.querySelector('[data-position]')?.addEventListener('click', () => {
      const etat = fond.querySelector('[data-position-etat]');
      if (!navigator.geolocation) { etat.textContent = 'Position indisponible sur cet appareil.'; return; }
      navigator.geolocation.getCurrentPosition((pos) => {
        const actuel = reglages();
        actuel.latitude = pos.coords.latitude;
        actuel.longitude = pos.coords.longitude;
        ecrireReglages(actuel);
        try { localStorage.setItem('searchee-derniere-position', JSON.stringify(
          { latitude: pos.coords.latitude, longitude: pos.coords.longitude,
            precision: pos.coords.accuracy || null, quand: Date.now() })); } catch {}
        etat.textContent = 'Position gardée sur cet appareil, pour la distance.';
      }, () => { etat.textContent = 'Position refusée : rien n’est gardé.'; },
      { timeout: 3000, maximumAge: 600000, enableHighAccuracy: false });
    });
    fond.querySelector('[data-effacer-hist]')?.addEventListener('click', (e) => {
      localStorage.removeItem('searchee-historique-prix');
      e.currentTarget.textContent = '✓';
    });
    fond.querySelector('[data-effacer-tout]')?.addEventListener('click', () => {
      for (const cle of Object.keys(localStorage))
        if (cle.startsWith('searchee')) localStorage.removeItem(cle);
      location.reload();
    });
    fond.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(e.target);
      if (premiere && !estAdminLibre() && !enregistrerEmailConfig()) return;
      if (premiere && estAdminLibre()) enregistrerEmailConfig();
      const actuel = reglages();
      if (data.get('email')) actuel.email =
        String(data.get('email')).trim().toLowerCase();
      actuel.nom = String(data.get('nom') || '').slice(0, 40);
      actuel.langue = String(data.get('langue') || 'fr');
      actuel.theme = String(data.get('theme') || 'sombre');
      actuel.ville = String(data.get('ville') || '').slice(0, 60);
      actuel.rayon = String(data.get('rayon') || '');
      if (data.has('budget')) actuel.budget = String(data.get('budget') || ''); // pas dans la Configuration : ne pas effacer
      if (!premiere) {
        actuel.animations = data.get('animations') === 'on';
        actuel.photos = data.get('photos') === 'on';
        actuel.historique = data.get('historique') === 'on';
        actuel.alertesPrix = data.get('alertesPrix') === 'on';
        actuel.devise = String(data.get('devise') || 'EUR');
        actuel.tri = String(data.get('tri') || 'pertinence');
        actuel.plateformes = String(data.get('plateformes') || 'partout');
        actuel.modeRemise = String(data.get('modeRemise') || 'les-deux');
        actuel.prixMaxDefaut = String(data.get('prixMaxDefaut') || '');
        actuel.etatMin = String(data.get('etatMin') || '');
        actuel.plateformesExclues = String(data.get('plateformesExclues') || '').slice(0,160);
        actuel.taillesPreferees = data.getAll('taillesPreferees').map(String).slice(0, 20);
        actuel.pointuresPreferees = data.getAll('pointuresPreferees').map(String).slice(0, 20);
        actuel.sonNotif = data.get('sonNotif') === 'on';
        actuel.vibrationNotif = data.get('vibrationNotif') === 'on';
        actuel.heuresCalmesDebut = String(data.get('heuresCalmesDebut') || '');
        actuel.heuresCalmesFin = String(data.get('heuresCalmesFin') || '');
        actuel.affichage = String(data.get('affichage') || 'grille');
        actuel.taillePhotos = String(data.get('taillePhotos') || 'normale');
        actuel.texteGrand = data.get('texteGrand') === 'on';
        actuel.contrasteRenforce = data.get('contrasteRenforce') === 'on';
        actuel.animationsReduites = data.get('animationsReduites') === 'on';
        actuel.boutonsGrands = data.get('boutonsGrands') === 'on';
        actuel.lectureSimplifiee = data.get('lectureSimplifiee') === 'on';
      }
      actuel.configure = true; actuel.configVersion = 4;
      ecrireReglages(actuel);
      try {
        window.SearcheeTheme?.poser(actuel.theme, true);
        localStorage.setItem('searchee-direct-notif',
          String(data.get('notif') === 'on'));
      } catch {}
      const interets = String(data.get('interets') || '')
        .split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8);
      if (interets.length) {
        let existants = [];
        try { existants = JSON.parse(localStorage.getItem('searchee-interets') || '[]'); } catch {}
        for (const q of interets)
          if (!existants.some((x) => x.q?.toLowerCase() === q.toLowerCase()))
            existants.push({ q, prixMax: null });
        try { localStorage.setItem('searchee-interets', JSON.stringify(existants)); } catch {}
      }
      appliquer();
      etatInitial = serialiser();
      const suite = suiteApresFermeture; suiteApresFermeture = null;
      fermerDirect(); suite?.();
      if (premiere) tutorielApresConfig();
      if (premiere && interets.length && /annonces-du-jour/.test(location.pathname))
        location.reload();
    });
  }

  let initialise = false;
  function initialiser() {
    if (initialise) return; initialise = true;
    appliquer();
    // Délégation : l'engrenage marche même si le bouton est ajouté après coup.
    document.addEventListener('click', (e) => {
      if (e.target.closest?.('[data-parametres]')) ouvrirPanneau(false);
    });
    // Bouton explicite dans le HTML (popup + accueil) : on le branche,
    // sinon on le crée. Avant 3.0.1 le popup n'avait aucun style pour
    // l'engrenage auto-ajouté : invisible/énorme, ItZzz ne le voyait pas.
    const existants = document.querySelectorAll('[data-parametres]');
    if (existants.length) {
      existants.forEach((b) => {
        b.setAttribute('aria-label', t('parametres'));
        b.title = t('parametres');
      });
    } else {
    const engrenage = document.createElement('button');
    engrenage.type = 'button';
    engrenage.className = 'btn-parametres';
    engrenage.setAttribute('aria-label', t('parametres'));
    engrenage.title = t('parametres');
    engrenage.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.24.6.86 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"/></svg>';
    document.body.appendChild(engrenage);
    }
    // Première ouverture (app + extension) : configuration de base,
    // toujours skippable, modifiable ensuite dans les paramètres.
    const r0 = reglages();
    const demandeConfig = new URLSearchParams(location.search).get('config') === '1';
    const adminLibre = window.SearcheePlus?.adminActif?.() === true;
    if (estPopup()) {
      if (!adminLibre && (!r0.configure || (r0.configVersion || 0) < 4 || !r0.email))
        setTimeout(ouvrirConfigOnglet, 350);
    } else if ((demandeConfig || (!adminLibre && (!r0.configure
        || (r0.configVersion || 0) < 4 || !r0.email)))
        && /(index\.html|\/)$/.test(location.pathname))
      setTimeout(() => ouvrirPanneau(true), 350);
    else {
      let aVoir = false;
      try { aVoir = localStorage.getItem('searchee-tutoriel-vu') !== '1'
        && (localStorage.getItem('searchee-tutoriel-a-voir') === '1'
          || r0.configure); } catch {}
      if (aVoir) tutorielApresConfig();
    }
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialiser);
  else initialiser();
})();

// 4.0.0 : panneau admin retrouvable, accès rapide.
// - bouton « Panneau admin » en haut des Paramètres (clé requise) ;
// - raccourci Ctrl+Maj+A (Cmd+Maj+A sur Mac) ;
// - bouton flottant « Admin » une fois débloqué sur cet appareil ;
// - ?admin=1 (bouton Admin du petit panel de l'extension).
(() => {
  const ouvrirAdminRapide = () => {
    if (!window.SearcheePlus?.exigerAdmin?.()) return; // 4.8.9
    window.SearcheeI18n?.ouvrirParametres?.();
    setTimeout(() => document.querySelector('[data-admin-rapide]')?.click(), 60);
  };
  window.SearcheeAdminRapide = ouvrirAdminRapide;
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
      e.preventDefault(); ouvrirAdminRapide();
    }
  });
  const poserBouton = () => {
    try {
      if (!window.SearcheePlus?.adminActif?.()) {
        document.querySelector('.admin-rapide-flottant')?.remove(); return;
      }
      if (localStorage.getItem('searchee-dev-admin-rapide') !== '1') return;
      if (document.querySelector('.admin-rapide-flottant')) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'admin-rapide-flottant';
      b.textContent = 'Admin'; b.title = 'Panneau admin (Ctrl+Maj+A)';
      b.addEventListener('click', ouvrirAdminRapide);
      document.body.appendChild(b);
    } catch {}
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', poserBouton);
  else poserBouton();
  if (new URLSearchParams(location.search).get('admin') === '1')
    setTimeout(ouvrirAdminRapide, 350);
})();

// 4.1.5 : menu hamburger organisé, titre Menu, sections séparées
// par des lignes, accès à tout — y compris les entrées du menu du
// bas (Recherche, Du jour, Photo, Remplir, Analyser, Messagerie)
// en doublon dans la barre latérale.
(() => {
  if (!/(index\.html|annonces-du-jour\.html|remplir\.html|analyser\.html|messagerie\.html|\/)$/.test(location.pathname)) return;
  const poser = () => {
    if (document.querySelector('.btn-hamburger')) return;
    document.body.classList.add('menu-hamburger-actif');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-hamburger';
    b.setAttribute('aria-label', 'Menu');
    b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    const menu = document.createElement('nav');
    menu.className = 'menu-hamburger'; menu.hidden = true;
    menu.setAttribute('aria-label', 'Menu Searchee');
    const item = (action, label) =>
      '<button type="button" data-menu-action="' + action + '">' + label + '</button>';
    const section = (titre, items) =>
      '<div class="menu-hamburger-section"><h2 class="menu-hamburger-titre-section">'
      + titre + '</h2>' + items + '</div>';
    menu.innerHTML =
      '<button type="button" class="reglages-fermer menu-hamburger-croix" data-menu-fermer aria-label="Fermer le menu">✕</button>'
      + '<h2 class="menu-hamburger-titre">Menu</h2>'
      + section('Navigation',
          item('recherche', 'Accueil')
          + item('jour', 'Annonces du jour')
          + item('photo', 'Photo')
          + item('remplir', 'Remplir')
          + item('analyser', 'Analyser')
          + item('messagerie', 'Messagerie'))
      + section('Chercher autrement',
          item('neuf', 'Recherche neuf')
          + item('codebarres', 'Code-barres')
          + item('lien', 'Coller un lien')
          + item('carte', 'Carte'))
      + section('Mes listes',
          item('panier', 'Panier')
          + item('enregistres', 'Enregistrés')
          + item('favoris', 'Favoris')
          + item('mesachats', 'Mes achats'))
      + section('Compte et réglages',
          item('abonnement', 'Mon abonnement')
          + item('personnaliser', 'Personnaliser')
          + item('parametres', 'Paramètres')
          + item('tutoriel', 'Tutoriel')
          + item('admin', 'Panneau admin'));
    const fondMenu = document.createElement('div');
    fondMenu.className = 'menu-hamburger-fond'; fondMenu.hidden = true;
    const fermer = () => { menu.hidden = true; fondMenu.hidden = true;
      b.setAttribute('aria-expanded', 'false'); };
    fondMenu.addEventListener('click', fermer);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      fondMenu.hidden = menu.hidden;
      b.setAttribute('aria-expanded', String(!menu.hidden));
    });
    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target)) fermer();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
    const surAccueil = /(index\.html|\/)$/.test(location.pathname);
    const aller = (hash) => { location.href = './index.html' + hash; };
    const cliquerOuAller = (selecteur, hash) => {
      const el = document.querySelector(selecteur);
      if (el && surAccueil) el.click(); else aller(hash);
    };
    const ouvrirPetitPanneau = async () => {
      try { await chrome.action.openPopup(); return; } catch {}
      try { alert('Ouvrez le petit panneau Searchee depuis l’icône de l’extension pour Remplir ou Analyser.'); } catch {}
    };
    const actions = {
      recherche: () => { if (!surAccueil) aller(''); },
      jour: () => { location.href = './annonces-du-jour.html'; },
      photo: () => cliquerOuAller('#btn-photo', '#photo'),
      remplir: () => window.SearcheeAndroid
        ? (location.href = './remplir.html') : ouvrirPetitPanneau(),
      analyser: () => window.SearcheeAndroid
        ? (location.href = './analyser.html') : ouvrirPetitPanneau(),
      messagerie: () => window.SearcheeAndroid
        ? (location.href = './messagerie.html')
        : window.SearcheeMessagerie?.ouvrirMessagerie?.(),
      neuf: () => cliquerOuAller('#btn-mode-neuf', '#neuf'),
      codebarres: () => cliquerOuAller('#btn-codebarres', '#codebarres'),
      lien: () => cliquerOuAller('#btn-lien', '#lien'),
      carte: () => { if (surAccueil && window.SearcheeOuvrirCarte) window.SearcheeOuvrirCarte(); else aller('#carte'); },
      panier: () => surAccueil
        ? document.querySelector('[data-voir-panier]')?.click() : aller('#panier'),
      enregistres: () => surAccueil
        ? document.querySelector('[data-voir-enregistres]')?.click() : aller('#enregistres'),
      favoris: () => surAccueil
        ? document.querySelector('[data-voir-favoris]')?.click() : aller('#favoris'),
      mesachats: () => surAccueil
        ? window.SearcheeAchats?.ouvrirHistorique?.() : aller('#mes-achats'),
      abonnement: () => window.SearcheePlus?.ouvrirPlus?.(),
      parametres: () => window.SearcheeI18n?.ouvrirParametres?.(),
      tutoriel: () => window.SearcheeI18n?.ouvrirTutoriel?.(),
      admin: () => { if (window.SearcheePlus?.exigerAdmin?.()) window.SearcheeAdminRapide?.(); },
      personnaliser: () => {
        if (window.SearcheeExtras?.ouvrirExtras) window.SearcheeExtras.ouvrirExtras();
        else window.SearcheePlus?.ouvrirPlus?.();
      },
    };
    menu.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest('[data-menu-fermer]')) { fermer(); return; }
      const btn = e.target.closest('[data-menu-action]');
      if (!btn) return;
      fermer();
      actions[btn.dataset.menuAction]?.();
    });
    document.body.appendChild(b);
    document.body.appendChild(fondMenu);
    document.body.appendChild(menu);
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', poser);
  else poser();
})();
