import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate,
                         UNUserNotificationCenterDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions:
            [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        UISceneConfiguration(name: "Default Configuration",
                             sessionRole: connectingSceneSession.role)
    }

    // MARK: - Push APNs (préparé, voir Notifications.swift)

    func application(_ application: UIApplication,
                     didRegisterForRemoteNotificationsWithDeviceToken
                        deviceToken: Data) {
        Notifications.enregistrerJeton(deviceToken)
    }

    func application(_ application: UIApplication,
                     didFailToRegisterForRemoteNotificationsWithError
                        error: Error) {
        // Sans entitlement push (compte gratuit), c'est attendu :
        // les notifications locales restent disponibles.
        NSLog("Searchee push non enregistré: %@", error.localizedDescription)
    }

    // MARK: - Notifications reçues

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler:
            @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound, .badge])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        if let url = response.notification.request.content
            .userInfo["url"] as? String {
            NotificationCenter.default.post(
                name: .searcheePartageEntrant, object: nil,
                userInfo: ["url": url, "source": "notification"])
        }
        completionHandler()
    }
}
