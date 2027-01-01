import AVFoundation
import Foundation
import MessageUI
import Speech
import UIKit
import WebKit

/// Pont natif iOS : mêmes méthodes que le pont Android
/// (MainActivity.Pont), transportées par WKScriptMessageHandler.
/// Le JS envoie {methode, id?, ...} ; les méthodes à réponse
/// répondent via window.__searcheeReponse(id, json), comme Android.
final class PontNatif: NSObject, WKScriptMessageHandler {
    static let agentUtilisateur =
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
        + "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 "
        + "Mobile/15E148 Safari/604.1"

    weak var webView: WKWebView?
    weak var presentateur: UIViewController?
    private let photoPicker = PhotoPicker()
    private let synthese = AVSpeechSynthesizer()
    private var sessionFetch: URLSession!

    override init() {
        super.init()
        let config = URLSessionConfiguration.default
        config.httpCookieStorage = .shared
        config.httpShouldSetCookies = true
        config.timeoutIntervalForRequest = 20
        sessionFetch = URLSession(configuration: config)
    }

    // MARK: - Réception

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard let dico = message.body as? [String: Any],
              let methode = dico["methode"] as? String else { return }
        let id = dico["id"] as? String
        func texte(_ cle: String) -> String { dico[cle] as? String ?? "" }
        func nombre(_ cle: String, defaut: Int) -> Int {
            (dico[cle] as? NSNumber)?.intValue ?? defaut
        }

        switch methode {
        case "fetchPlateforme":
            fetchPlateforme(id: id, url: texte("url"), entetesJson: texte("entetes"))
        case "leboncoin":
            leboncoin(id: id, q: texte("q"), delaiMs: nombre("delaiMs", defaut: 8000))
        case "visiteNeuf":
            visite(id: id, url: texte("url"), delaiMs: nombre("delaiMs", defaut: 9000),
                   fichier: "neuf-extract.js", appel: "extraireCartesNeuf()",
                   cleResultats: "cartes")
        case "visiteAnnonce":
            visite(id: id, url: texte("url"), delaiMs: nombre("delaiMs", defaut: 12000),
                   fichier: "annonce-extract.js", appel: "extraireAnnonce()",
                   cleResultats: nil)
        case "rechercheWeb":
            visite(id: id, url: texte("url"), delaiMs: nombre("delaiMs", defaut: 12000),
                   fichier: "recherche-extract.js", appel: "extraireResultatsWeb()",
                   cleResultats: "resultats")
        case "messagerie":
            messagerie(id: id, url: texte("url"), action: texte("action"),
                       texteMessage: texte("texte"))
        case "identifierPhoto":
            identifierPhoto(id: id, base64: texte("base64"), mime: texte("mime"))
        case "photoChoisir":
            photoChoisir(id: id, source: texte("arg0").isEmpty ? texte("source") : texte("arg0"))
        case "reconnaissanceVocale", "dicteeMessage":
            reconnaissanceVocale(id: id, langue: texte("langue"))
        case "keychainLire":
            repondre(id, ["valeur": Keychain.lire(texte("arg0")) ?? ""])
        case "keychainEcrire":
            repondre(id, ["ok": Keychain.ecrire(texte("arg0"), valeur: texte("arg1"))])
        case "keychainEffacer":
            repondre(id, ["ok": Keychain.effacer(texte("arg0"))])
        case "pushDemander":
            Notifications.demanderAutorisation { [weak self] accorde in
                self?.repondre(id, ["accorde": accorde,
                                     "jeton": Notifications.jeton ?? ""])
            }
        case "copier":
            UIPasteboard.general.string = texte("texte")
        case "partagerTexte":
            partager(titre: texte("titre"), texte: texte("texte"))
        case "envoyerEmail":
            envoyerEmail(sujet: texte("sujet"), corps: texte("corps"))
        case "ouvrirNavigateur", "connecterMessagerie":
            ouvrirExterne(texte("url"))
        case "ouvrirAnnonce":
            if !texte("message").isEmpty {
                UIPasteboard.general.string = texte("message")
            }
            ouvrirExterne(texte("url"))
        case "notifier":
            Notifications.notifier(titre: texte("titre"), texte: texte("texte"))
        case "notifierAnnonce":
            Notifications.notifier(titre: texte("titre"), texte: texte("texte"),
                                   url: texte("url"))
        case "lireTexte":
            lireTexte(texte("texte"), langue: texte("langue"))
        case "arreterLecture":
            synthese.stopSpeaking(at: .immediate)
        case "configurerSurveillance":
            // Préparé : la surveillance iOS passe par le push serveur
            // (APNs), pas par un service d'arrière-plan. On mémorise la
            // configuration pour l'envoi au serveur quand le push sera
            // activé (compte Apple payant requis).
            UserDefaults.standard.set(texte("json"),
                                      forKey: "searchee-surveillance-config")
        case "majIconePlus", "majIconeLogo":
            // Préparé, non activé : les icônes alternatives iOS doivent
            // être déclarées dans Info.plist (CFBundleAlternateIcons) et
            // embarquées en PNG ; à brancher avec les visuels définitifs.
            break
        case "acheterAbonnement", "restaurerAchat":
            // Apple impose StoreKit (achat intégré) pour les abonnements
            // vendus dans l'app : Stripe dans l'app = rejet (règle 3.1.1).
            // À implémenter avec le compte Apple Developer payant et les
            // produits créés dans App Store Connect. En attendant, aucun
            // paiement n'est déclenché depuis iOS.
            if let id {
                repondre(id, ["erreur": "Achat iOS pas encore disponible."])
            }
            evalJS("window.dispatchEvent(new CustomEvent("
                   + "'searchee-achat-ios-indisponible'))")
        default:
            if let id { repondre(id, ["erreur": "méthode inconnue: \(methode)"]) }
        }
    }

    // MARK: - Réponse vers le JS

    func repondre(_ id: String?, _ objet: [String: Any]) {
        guard let id else { return }
        guard let donnees = try? JSONSerialization.data(withJSONObject: objet),
              let json = String(data: donnees, encoding: .utf8) else { return }
        // id et json passent par JSON pour être des littéraux JS sûrs.
        let idJS = (try? JSONSerialization.data(withJSONObject: [id]))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        let jsonJS = (try? JSONSerialization.data(withJSONObject: [json]))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        evalJS("window.__searcheeReponse && window.__searcheeReponse("
               + "\(idJS)[0], \(jsonJS)[0])")
    }

    func evalJS(_ script: String) {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(script, completionHandler: nil)
        }
    }

    // MARK: - Fetch plateformes (sans CORS, cookies de session)

    private func fetchPlateforme(id: String?, url: String, entetesJson: String) {
        guard let cible = URL(string: url), cible.scheme == "https" else {
            repondre(id, ["erreur": "adresse invalide"])
            return
        }
        var requete = URLRequest(url: cible)
        requete.setValue(Self.agentUtilisateur, forHTTPHeaderField: "User-Agent")
        requete.setValue("fr-FR,fr;q=0.9", forHTTPHeaderField: "Accept-Language")
        if let donnees = entetesJson.data(using: .utf8),
           let entetes = try? JSONSerialization.jsonObject(with: donnees)
            as? [String: String] {
            for (cle, valeur) in entetes
            where !["host", "content-length"].contains(cle.lowercased()) {
                requete.setValue(valeur, forHTTPHeaderField: cle)
            }
        }
        sessionFetch.dataTask(with: requete) { [weak self] donnees, reponse, erreur in
            if let erreur {
                self?.repondre(id, ["erreur": erreur.localizedDescription])
                return
            }
            let http = reponse as? HTTPURLResponse
            let texte = donnees.flatMap {
                String(data: $0.prefix(3_000_000), encoding: .utf8)
                    ?? String(data: $0.prefix(3_000_000), encoding: .isoLatin1)
            } ?? ""
            self?.repondre(id, [
                "status": http?.statusCode ?? 0,
                "texte": texte,
                "url": http?.url?.absoluteString ?? url,
            ])
        }.resume()
    }

    // MARK: - Visites invisibles (Leboncoin, neuf, annonce, recherche)

    private func leboncoin(id: String?, q: String, delaiMs: Int) {
        let requete = q.trimmingCharacters(in: .whitespaces).prefix(80)
        guard !requete.isEmpty else {
            repondre(id, ["statut": "vide", "annonces": []])
            return
        }
        var composants = URLComponents(string: "https://www.leboncoin.fr/recherche")!
        composants.queryItems = [
            URLQueryItem(name: "text", value: String(requete)),
            URLQueryItem(name: "sort", value: "time"),
            URLQueryItem(name: "order", value: "desc"),
        ]
        guard let url = composants.url,
              let script = VisiteurWeb.scriptExtracteur(
                fichier: "leboncoin-extract.js", appel: "extraireLeboncoin()")
        else {
            repondre(id, ["statut": "erreur", "annonces": [],
                          "note": "extracteur introuvable"])
            return
        }
        VisiteurWeb.partage.visiter(
            url: url, delaiMs: min(15000, max(3000, delaiMs)), script: script,
            satisfait: { !(($0["annonces"] as? [Any])?.isEmpty ?? true) }
        ) { [weak self] resultat in
            if let annonces = resultat["annonces"] as? [Any], !annonces.isEmpty {
                self?.repondre(id, ["statut": "ok", "code": 200,
                                    "annonces": annonces])
            } else if resultat["bloque"] as? Bool == true {
                self?.repondre(id, [
                    "statut": "bloque", "annonces": [],
                    "note": "Leboncoin demande une vérification (captcha) : "
                        + "accès bloqué temporairement, sans nouvelle "
                        + "tentative automatique. Ouvrez leboncoin.fr une "
                        + "fois vous-même, puis réessayez."])
            } else if resultat.isEmpty {
                self?.repondre(id, ["statut": "lent", "annonces": [],
                                    "note": "Leboncoin répond trop lentement "
                                        + "pour le moment."])
            } else {
                self?.repondre(id, ["statut": "vide", "code": 200, "annonces": []])
            }
        }
    }

    private func visite(id: String?, url: String, delaiMs: Int,
                        fichier: String, appel: String, cleResultats: String?) {
        guard let cible = URL(string: url), cible.scheme == "https",
              let script = VisiteurWeb.scriptExtracteur(fichier: fichier, appel: appel)
        else {
            repondre(id, ["erreur": "visite impossible"])
            return
        }
        VisiteurWeb.partage.visiter(
            url: cible, delaiMs: min(20000, max(3000, delaiMs)), script: script,
            satisfait: { resultat in
                guard let cle = cleResultats else { return !resultat.isEmpty }
                return !(resultat[cle] as? [Any])?.isEmpty ?? false
            }
        ) { [weak self] resultat in
            self?.repondre(id, resultat.isEmpty ? ["erreur": "page illisible"] : resultat)
        }
    }

    private func messagerie(id: String?, url: String, action: String,
                            texteMessage: String) {
        guard let cible = URL(string: url), cible.scheme == "https" else {
            repondre(id, ["erreur": "adresse invalide"])
            return
        }
        // Envoi uniquement sur clic explicite dans Searchee (action
        // "envoyer" + texte) ; lecture sinon. Même extracteur que
        // l'extension, session officielle partagée.
        let appel: String
        if action == "envoyer" || action == "offre" {
            let texteJS = (try? JSONSerialization.data(withJSONObject: [texteMessage]))
                .flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
            // Offre uniquement sur clic explicite dans Searchee :
            // proposerOffreMessagerie garde son résultat dans la
            // page, les sondages suivants le relisent.
            appel = action == "offre"
                ? "proposerOffreMessagerie(\(texteJS)[0])"
                : "envoyerMessagerie(\(texteJS)[0])"
        } else {
            appel = "extraireMessagerie()"
        }
        guard let script = VisiteurWeb.scriptExtracteur(
            fichier: "messagerie-extract.js", appel: appel) else {
            repondre(id, ["erreur": "extracteur introuvable"])
            return
        }
        VisiteurWeb.partage.visiter(
            url: cible, delaiMs: action == "offre" ? 25000 : 15000,
            script: script,
            satisfait: { resultat in
                if action == "offre" {
                    return resultat["enCours"] as? Bool != true
                        && !resultat.isEmpty
                }
                return !resultat.isEmpty
            }
        ) { [weak self] resultat in
            self?.repondre(id, resultat)
        }
    }

    // MARK: - Photo : identification visuelle en arrière-plan

    private func identifierPhoto(id: String?, base64: String, mime: String) {
        guard let image = Data(base64Encoded: base64) else {
            repondre(id, ["titres": [], "erreur": "photo illisible"])
            return
        }
        let frontiere = "----searchee\(Int(Date().timeIntervalSince1970 * 1000))"
        let url = URL(string: "https://lens.google.com/v3/upload?stcs="
                      + "\(Int(Date().timeIntervalSince1970 * 1000))")!
        var requete = URLRequest(url: url)
        requete.httpMethod = "POST"
        requete.setValue(Self.agentUtilisateur, forHTTPHeaderField: "User-Agent")
        requete.setValue("fr-FR,fr;q=0.9", forHTTPHeaderField: "Accept-Language")
        requete.setValue("multipart/form-data; boundary=\(frontiere)",
                         forHTTPHeaderField: "Content-Type")
        var corps = Data()
        corps.append("--\(frontiere)\r\n".data(using: .utf8)!)
        corps.append(("Content-Disposition: form-data; name=\"encoded_image\"; "
                      + "filename=\"photo.jpg\"\r\n").data(using: .utf8)!)
        corps.append("Content-Type: \(mime.isEmpty ? "image/jpeg" : mime)\r\n\r\n"
            .data(using: .utf8)!)
        corps.append(image)
        corps.append("\r\n--\(frontiere)--\r\n".data(using: .utf8)!)
        requete.httpBody = corps

        // Ne pas suivre la redirection : elle mène à la page de
        // résultats, lue ensuite en invisible (aucun nom affiché).
        let session = URLSession(configuration: .default,
                                 delegate: SansRedirection(), delegateQueue: nil)
        session.dataTask(with: requete) { [weak self] _, reponse, erreur in
            let http = reponse as? HTTPURLResponse
            let lieu = http?.value(forHTTPHeaderField: "Location")
            guard erreur == nil, let lieu, lieu.hasPrefix("https://"),
                  let cible = URL(string: lieu) else {
                self?.repondre(id, ["titres": [],
                                    "statut": http?.statusCode ?? 0,
                                    "erreur": "identification impossible"])
                return
            }
            let script = "(function(){ try {"
                + " var titres = [...document.querySelectorAll('a')]"
                + ".map(function(a){ return (a.textContent||'').trim(); })"
                + ".filter(function(t){ return t.length >= 4; });"
                + " return JSON.stringify({titres: [...new Set(titres)].slice(0, 60),"
                + " html: document.documentElement.outerHTML.slice(0, 400000)});"
                + " } catch(e) { return JSON.stringify({titres: []}); } })()"
            VisiteurWeb.partage.visiter(
                url: cible, delaiMs: 20000, script: script,
                satisfait: { !(($0["titres"] as? [Any])?.isEmpty ?? true) }
            ) { resultat in
                self?.repondre(id, resultat.isEmpty ? ["titres": []] : resultat)
            }
        }.resume()
    }

    private func photoChoisir(id: String?, source: String) {
        guard let presentateur else {
            repondre(id, ["erreur": "écran indisponible"])
            return
        }
        photoPicker.choisir(source: source, depuis: presentateur) { [weak self] base64, erreur in
            if let base64 {
                self?.repondre(id, ["base64": base64, "mime": "image/jpeg"])
            } else {
                self?.repondre(id, ["erreur": erreur ?? "aucune photo choisie"])
            }
        }
    }

    // MARK: - Voix

    private func reconnaissanceVocale(id: String?, langue: String) {
        SFSpeechRecognizer.requestAuthorization { [weak self] statut in
            guard statut == .authorized else {
                self?.repondre(id, ["texte": "", "erreur": "micro non autorisé"])
                return
            }
            AVAudioSession.sharedInstance().requestRecordPermission { accorde in
                guard accorde else {
                    self?.repondre(id, ["texte": "", "erreur": "micro non autorisé"])
                    return
                }
                DispatchQueue.main.async {
                    self?.ecouter(id: id, langue: langue)
                }
            }
        }
    }

    private var moteurAudio: AVAudioEngine?
    private var tacheVocale: SFSpeechRecognitionTask?

    private func ecouter(id: String?, langue: String) {
        let locale = Locale(identifier: langue.isEmpty ? "fr-FR" : langue)
        guard let reconnaisseur = SFSpeechRecognizer(locale: locale),
              reconnaisseur.isAvailable else {
            repondre(id, ["texte": "", "erreur": "reconnaissance indisponible"])
            return
        }
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.record, mode: .measurement, options: .duckOthers)
        try? session.setActive(true, options: .notifyOthersOnDeactivation)

        let moteur = AVAudioEngine()
        moteurAudio = moteur
        let requete = SFSpeechAudioBufferRecognitionRequest()
        requete.shouldReportPartialResults = true
        var termine = false
        var dernierTexte = ""
        let finir: () -> Void = { [weak self] in
            guard !termine else { return }
            termine = true
            moteur.stop()
            moteur.inputNode.removeTap(onBus: 0)
            self?.tacheVocale?.cancel()
            self?.tacheVocale = nil
            self?.moteurAudio = nil
            try? AVAudioSession.sharedInstance()
                .setActive(false, options: .notifyOthersOnDeactivation)
            self?.repondre(id, ["texte": dernierTexte])
        }
        tacheVocale = reconnaisseur.recognitionTask(with: requete) { resultat, erreur in
            if let resultat {
                dernierTexte = resultat.bestTranscription.formattedString
                if resultat.isFinal { finir() }
            }
            if erreur != nil { finir() }
        }
        let entree = moteur.inputNode
        let format = entree.outputFormat(forBus: 0)
        entree.installTap(onBus: 0, bufferSize: 1024, format: format) { tampon, _ in
            requete.append(tampon)
        }
        moteur.prepare()
        do {
            try moteur.start()
        } catch {
            finir()
            return
        }
        // 10 s maximum, comme une dictée courte.
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { finir() }
    }

    private func lireTexte(_ texte: String, langue: String) {
        guard !texte.isEmpty else { return }
        let enonce = AVSpeechUtterance(string: texte)
        enonce.voice = AVSpeechSynthesisVoice(
            language: langue.isEmpty ? "fr-FR" : langue)
        synthese.speak(enonce)
    }

    // MARK: - Partage / email / ouverture externe

    private func partager(titre: String, texte: String) {
        guard let presentateur else { return }
        let feuille = UIActivityViewController(
            activityItems: [texte], applicationActivities: nil)
        feuille.setValue(titre, forKey: "subject")
        if let pop = feuille.popoverPresentationController {
            pop.sourceView = presentateur.view
            pop.sourceRect = CGRect(x: presentateur.view.bounds.midX,
                                    y: presentateur.view.bounds.midY,
                                    width: 0, height: 0)
        }
        presentateur.present(feuille, animated: true)
    }

    private func envoyerEmail(sujet: String, corps: String) {
        guard let presentateur, MFMailComposeViewController.canSendMail() else {
            // Repli : l'app Mail via mailto.
            var composants = URLComponents(string: "mailto:")!
            composants.queryItems = [URLQueryItem(name: "subject", value: sujet),
                                     URLQueryItem(name: "body", value: corps)]
            if let url = composants.url { ouvrirExterne(url.absoluteString) }
            return
        }
        let composeur = MFMailComposeViewController()
        composeur.mailComposeDelegate = self
        composeur.setSubject(sujet)
        composeur.setMessageBody(corps, isHTML: false)
        presentateur.present(composeur, animated: true)
    }

    private func ouvrirExterne(_ urlTexte: String) {
        guard let url = URL(string: urlTexte),
              ["https", "http", "mailto", "tel"].contains(url.scheme ?? "")
        else { return }
        // Lien universel : l'app officielle s'ouvre si elle est
        // installée, sinon Safari (session déjà connectée).
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
    }
}

extension PontNatif: MFMailComposeViewControllerDelegate {
    func mailComposeController(_ controller: MFMailComposeViewController,
                               didFinishWith result: MFMailComposeResult,
                               error: Error?) {
        controller.dismiss(animated: true)
    }
}

/// Empêche URLSession de suivre la redirection de l'envoi photo.
private final class SansRedirection: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
