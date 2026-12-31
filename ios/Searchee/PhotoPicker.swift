import PhotosUI
import UIKit

/// Choix de photo natif (photothèque PHPicker, sans autorisation à
/// demander, ou appareil photo). Renvoie l'image en JPEG base64, prête
/// pour window.SearcheePhotoNative / identifierPhoto du pont.
/// L'input file HTML de l'interface fonctionne aussi dans WKWebView ;
/// ce sélecteur natif est l'alternative propre pour le bouton Photo.
final class PhotoPicker: NSObject {
    private var completion: ((String?, String?) -> Void)?
    private weak var presentateur: UIViewController?

    /// source : "phototheque" ou "appareil".
    /// completion(base64JPEG, erreur)
    func choisir(source: String, depuis vc: UIViewController,
                 completion: @escaping (String?, String?) -> Void) {
        self.completion = completion
        self.presentateur = vc
        if source == "appareil", UIImagePickerController.isSourceTypeAvailable(.camera) {
            let picker = UIImagePickerController()
            picker.sourceType = .camera
            picker.delegate = self
            vc.present(picker, animated: true)
        } else {
            var config = PHPickerConfiguration(photoLibrary: .shared())
            config.filter = .images
            config.selectionLimit = 1
            let picker = PHPickerViewController(configuration: config)
            picker.delegate = self
            vc.present(picker, animated: true)
        }
    }

    private func terminer(image: UIImage?) {
        guard let image,
              let jpeg = image.redimensionnee(maxCote: 1600)
                .jpegData(compressionQuality: 0.85) else {
            completion?(nil, "photo illisible")
            completion = nil
            return
        }
        completion?(jpeg.base64EncodedString(), nil)
        completion = nil
    }
}

extension PhotoPicker: PHPickerViewControllerDelegate {
    func picker(_ picker: PHPickerViewController,
                didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let provider = results.first?.itemProvider,
              provider.canLoadObject(ofClass: UIImage.self) else {
            completion?(nil, "aucune photo choisie")
            completion = nil
            return
        }
        provider.loadObject(ofClass: UIImage.self) { [weak self] objet, _ in
            DispatchQueue.main.async {
                self?.terminer(image: objet as? UIImage)
            }
        }
    }
}

extension PhotoPicker: UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    func imagePickerController(
        _ picker: UIImagePickerController,
        didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
    ) {
        picker.dismiss(animated: true)
        terminer(image: info[.originalImage] as? UIImage)
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        picker.dismiss(animated: true)
        completion?(nil, "aucune photo choisie")
        completion = nil
    }
}

extension UIImage {
    func redimensionnee(maxCote: CGFloat) -> UIImage {
        let plusGrand = max(size.width, size.height)
        guard plusGrand > maxCote else { return self }
        let echelle = maxCote / plusGrand
        let cible = CGSize(width: size.width * echelle, height: size.height * echelle)
        let rendu = UIGraphicsImageRenderer(size: cible)
        return rendu.image { _ in draw(in: CGRect(origin: .zero, size: cible)) }
    }
}
