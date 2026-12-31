#!/usr/bin/env python3
"""Génère Searchee.xcodeproj/project.pbxproj + le schéma partagé.

Le projet est écrit à la main (aucun Mac ici) : ce générateur le rend
reproductible et relisible. Si Xcode le réécrit un jour, c'est sa
version qui fera foi ; relancer ce script écraserait ses changements.
Version alignée sur extension/manifest.json (même version partout).
"""
import hashlib
import json
import pathlib

ICI = pathlib.Path(__file__).resolve().parent
VERSION = json.loads(
    (ICI.parent / "extension" / "manifest.json").read_text())["version"]


def ident(nom):
    return hashlib.md5(nom.encode()).hexdigest()[:24].upper()


objets = []  # (id, corps)


def obj(nom, corps):
    objets.append((ident(nom), corps))
    return ident(nom)


def ref(nom):
    return ident(nom)


SOURCES_APP = ["AppDelegate.swift", "SceneDelegate.swift",
               "ViewController.swift", "PontNatif.swift", "VisiteurWeb.swift",
               "Keychain.swift", "PhotoPicker.swift", "Notifications.swift"]
SOURCES_SHARE = ["ShareViewController.swift"]

# --- Références de fichiers ---
for nom in SOURCES_APP:
    obj(f"file-{nom}",
        f'{{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; '
        f'path = {nom}; sourceTree = "<group>"; }}')
    obj(f"build-{nom}",
        f'{{isa = PBXBuildFile; fileRef = {ref(f"file-{nom}")} /* {nom} */; }}')
for nom in SOURCES_SHARE:
    obj(f"file-share-{nom}",
        f'{{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; '
        f'path = {nom}; sourceTree = "<group>"; }}')
    obj(f"build-share-{nom}",
        f'{{isa = PBXBuildFile; fileRef = {ref(f"file-share-{nom}")} '
        f'/* {nom} */; }}')
obj("file-info-app",
    '{isa = PBXFileReference; lastKnownFileType = text.plist.xml; '
    'path = Info.plist; sourceTree = "<group>"; }')
obj("file-info-share",
    '{isa = PBXFileReference; lastKnownFileType = text.plist.xml; '
    'path = Info.plist; sourceTree = "<group>"; }')
obj("file-entitlements",
    '{isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; '
    'path = Searchee.entitlements; sourceTree = "<group>"; }')
obj("file-entitlements-share",
    '{isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; '
    'path = SearcheeShare.entitlements; sourceTree = "<group>"; }')
obj("file-privacy",
    '{isa = PBXFileReference; lastKnownFileType = text.plist.xml; '
    'path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; }')
obj("build-privacy",
    f'{{isa = PBXBuildFile; fileRef = {ref("file-privacy")} '
    f'/* PrivacyInfo.xcprivacy */; }}')
obj("file-assets",
    '{isa = PBXFileReference; lastKnownFileType = folder.assetcatalog; '
    'path = Assets.xcassets; sourceTree = "<group>"; }')
obj("build-assets",
    f'{{isa = PBXBuildFile; fileRef = {ref("file-assets")} '
    f'/* Assets.xcassets */; }}')
obj("file-www",
    '{isa = PBXFileReference; lastKnownFileType = folder; path = www; '
    'sourceTree = "<group>"; }')
obj("build-www",
    f'{{isa = PBXBuildFile; fileRef = {ref("file-www")} /* www */; }}')
obj("file-app",
    '{isa = PBXFileReference; explicitFileType = wrapper.application; '
    'includeInIndex = 0; path = Searchee.app; sourceTree = BUILT_PRODUCTS_DIR; }')
obj("file-appex",
    '{isa = PBXFileReference; explicitFileType = "wrapper.app-extension"; '
    'includeInIndex = 0; path = SearcheeShare.appex; '
    'sourceTree = BUILT_PRODUCTS_DIR; }')
obj("build-appex",
    f'{{isa = PBXBuildFile; fileRef = {ref("file-appex")} '
    f'/* SearcheeShare.appex */; settings = '
    f'{{ATTRIBUTES = (RemoveHeadersOnCopy, ); }}; }}')

# --- Groupes ---
enfants_app = ", ".join(
    [f'{ref(f"file-{n}")} /* {n} */' for n in SOURCES_APP]
    + [f'{ref("file-assets")} /* Assets.xcassets */',
       f'{ref("file-privacy")} /* PrivacyInfo.xcprivacy */',
       f'{ref("file-info-app")} /* Info.plist */',
       f'{ref("file-entitlements")} /* Searchee.entitlements */'])
obj("groupe-app",
    f'{{isa = PBXGroup; children = ({enfants_app}, ); path = Searchee; '
    f'sourceTree = "<group>"; }}')
enfants_share = ", ".join(
    [f'{ref(f"file-share-{n}")} /* {n} */' for n in SOURCES_SHARE]
    + [f'{ref("file-info-share")} /* Info.plist */',
       f'{ref("file-entitlements-share")} /* SearcheeShare.entitlements */'])
obj("groupe-share",
    f'{{isa = PBXGroup; children = ({enfants_share}, ); '
    f'path = SearcheeShare; sourceTree = "<group>"; }}')
obj("groupe-produits",
    f'{{isa = PBXGroup; children = ({ref("file-app")} /* Searchee.app */, '
    f'{ref("file-appex")} /* SearcheeShare.appex */, ); name = Products; '
    f'sourceTree = "<group>"; }}')
obj("groupe-principal",
    f'{{isa = PBXGroup; children = ({ref("groupe-app")} /* Searchee */, '
    f'{ref("groupe-share")} /* SearcheeShare */, '
    f'{ref("file-www")} /* www */, '
    f'{ref("groupe-produits")} /* Products */, ); sourceTree = "<group>"; }}')

# --- Phases ---
obj("phase-sources-app",
    '{isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = ('
    + ", ".join(f'{ref(f"build-{n}")} /* {n} */' for n in SOURCES_APP)
    + ', ); runOnlyForDeploymentPostprocessing = 0; }')
obj("phase-sources-share",
    '{isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = ('
    + ", ".join(f'{ref(f"build-share-{n}")} /* {n} */' for n in SOURCES_SHARE)
    + ', ); runOnlyForDeploymentPostprocessing = 0; }')
obj("phase-ressources-app",
    '{isa = PBXResourcesBuildPhase; buildActionMask = 2147483647; files = ('
    f'{ref("build-www")} /* www */, {ref("build-assets")} /* Assets.xcassets */, '
    f'{ref("build-privacy")} /* PrivacyInfo.xcprivacy */, ); '
    'runOnlyForDeploymentPostprocessing = 0; }')
obj("phase-ressources-share",
    '{isa = PBXResourcesBuildPhase; buildActionMask = 2147483647; files = (); '
    'runOnlyForDeploymentPostprocessing = 0; }')
obj("phase-frameworks-app",
    '{isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; '
    'files = (); runOnlyForDeploymentPostprocessing = 0; }')
obj("phase-frameworks-share",
    '{isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; '
    'files = (); runOnlyForDeploymentPostprocessing = 0; }')
obj("phase-embed",
    '{isa = PBXCopyFilesBuildPhase; buildActionMask = 2147483647; '
    'dstPath = ""; dstSubfolderSpec = 13; files = ('
    f'{ref("build-appex")} /* SearcheeShare.appex */, ); '
    'name = "Embed Foundation Extensions"; '
    'runOnlyForDeploymentPostprocessing = 0; }')

# --- Dépendance app -> extension ---
obj("proxy-share",
    '{isa = PBXContainerItemProxy; containerPortal = '
    f'{ref("projet")} /* Project object */; proxyType = 1; '
    f'remoteGlobalIDString = {ref("cible-share")}; '
    'remoteInfo = SearcheeShare; }')
obj("dependance-share",
    f'{{isa = PBXTargetDependency; target = {ref("cible-share")} '
    f'/* SearcheeShare */; targetProxy = {ref("proxy-share")}; }}')

# --- Configurations ---
def config(nom, reglages):
    lignes = "; ".join(f"{cle} = {valeur}" for cle, valeur in reglages.items())
    return obj(nom, f'{{isa = XCBuildConfiguration; buildSettings = '
                    f'{{{lignes}; }}; name = {nom.rsplit("-", 1)[-1]}; }}')


commun_projet = {
    "ALWAYS_SEARCH_USER_PATHS": "NO",
    "IPHONEOS_DEPLOYMENT_TARGET": "16.0",
    "SDKROOT": "iphoneos",
    "SUPPORTED_PLATFORMS": '"iphoneos iphonesimulator"',
    "SWIFT_VERSION": "5.0",
    "TARGETED_DEVICE_FAMILY": "1",
}
config("config-projet-Debug", {**commun_projet, "DEBUG_INFORMATION_FORMAT": "dwarf",
                               "SWIFT_OPTIMIZATION_LEVEL": '"-Onone"'})
config("config-projet-Release",
       {**commun_projet, "DEBUG_INFORMATION_FORMAT": '"dwarf-with-dsym"',
        "SWIFT_COMPILATION_MODE": "wholemodule",
        "SWIFT_OPTIMIZATION_LEVEL": '"-O"'})
obj("configs-projet",
    '{isa = XCConfigurationList; buildConfigurations = ('
    f'{ref("config-projet-Debug")} /* Debug */, '
    f'{ref("config-projet-Release")} /* Release */, ); '
    'defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }')

commun_app = {
    "ASSETCATALOG_COMPILER_APPICON_NAME": "AppIcon",
    "CODE_SIGN_STYLE": "Automatic",
    "CURRENT_PROJECT_VERSION": "1",
    "DEVELOPMENT_TEAM": '""',
    "GENERATE_INFOPLIST_FILE": "NO",
    "INFOPLIST_FILE": "Searchee/Info.plist",
    "LD_RUNPATH_SEARCH_PATHS": '"$(inherited) @executable_path/Frameworks"',
    "MARKETING_VERSION": VERSION,
    "PRODUCT_BUNDLE_IDENTIFIER": "fr.searchee.app",
    "PRODUCT_NAME": '"$(TARGET_NAME)"',
    "SWIFT_EMIT_LOC_STRINGS": "YES",
}
# CODE_SIGN_ENTITLEMENTS volontairement absent : push + App Group
# exigent un compte Apple Developer payant. Voir BLOCAGES-APPLE.md.
config("config-app-Debug", commun_app)
config("config-app-Release", commun_app)
obj("configs-app",
    '{isa = XCConfigurationList; buildConfigurations = ('
    f'{ref("config-app-Debug")} /* Debug */, '
    f'{ref("config-app-Release")} /* Release */, ); '
    'defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }')

commun_share = {
    "CODE_SIGN_STYLE": "Automatic",
    "CURRENT_PROJECT_VERSION": "1",
    "DEVELOPMENT_TEAM": '""',
    "GENERATE_INFOPLIST_FILE": "NO",
    "INFOPLIST_FILE": "SearcheeShare/Info.plist",
    "LD_RUNPATH_SEARCH_PATHS":
        '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
    "MARKETING_VERSION": VERSION,
    "PRODUCT_BUNDLE_IDENTIFIER": "fr.searchee.app.share",
    "PRODUCT_NAME": '"$(TARGET_NAME)"',
    "SKIP_INSTALL": "YES",
}
config("config-share-Debug", commun_share)
config("config-share-Release", commun_share)
obj("configs-share",
    '{isa = XCConfigurationList; buildConfigurations = ('
    f'{ref("config-share-Debug")} /* Debug */, '
    f'{ref("config-share-Release")} /* Release */, ); '
    'defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }')

# --- Cibles et projet ---
obj("cible-app",
    '{isa = PBXNativeTarget; buildConfigurationList = '
    f'{ref("configs-app")} /* Build configuration list for PBXNativeTarget "Searchee" */; '
    'buildPhases = ('
    f'{ref("phase-sources-app")} /* Sources */, '
    f'{ref("phase-frameworks-app")} /* Frameworks */, '
    f'{ref("phase-ressources-app")} /* Resources */, '
    f'{ref("phase-embed")} /* Embed Foundation Extensions */, ); '
    f'buildRules = (); dependencies = ({ref("dependance-share")}, ); '
    'name = Searchee; productName = Searchee; '
    f'productReference = {ref("file-app")} /* Searchee.app */; '
    'productType = "com.apple.product-type.application"; }')
obj("cible-share",
    '{isa = PBXNativeTarget; buildConfigurationList = '
    f'{ref("configs-share")} /* Build configuration list for PBXNativeTarget "SearcheeShare" */; '
    'buildPhases = ('
    f'{ref("phase-sources-share")} /* Sources */, '
    f'{ref("phase-frameworks-share")} /* Frameworks */, '
    f'{ref("phase-ressources-share")} /* Resources */, ); '
    'buildRules = (); dependencies = (); name = SearcheeShare; '
    'productName = SearcheeShare; '
    f'productReference = {ref("file-appex")} /* SearcheeShare.appex */; '
    'productType = "com.apple.product-type.app-extension"; }')
obj("projet",
    '{isa = PBXProject; attributes = {BuildIndependentTargetsInParallel = 1; '
    'LastSwiftUpdateCheck = 1500; LastUpgradeCheck = 1500; '
    'TargetAttributes = {'
    f'{ref("cible-app")} = {{CreatedOnToolsVersion = 15.0; }}; '
    f'{ref("cible-share")} = {{CreatedOnToolsVersion = 15.0; }}; }}; }}; '
    f'buildConfigurationList = {ref("configs-projet")} '
    '/* Build configuration list for PBXProject "Searchee" */; '
    'compatibilityVersion = "Xcode 14.0"; developmentRegion = fr; '
    'hasScannedForEncodings = 0; knownRegions = (fr, Base, ); '
    f'mainGroup = {ref("groupe-principal")}; '
    f'productRefGroup = {ref("groupe-produits")} /* Products */; '
    'projectDirPath = ""; projectRoot = ""; targets = ('
    f'{ref("cible-app")} /* Searchee */, '
    f'{ref("cible-share")} /* SearcheeShare */, ); }}')

lignes = ["// !$*UTF8*$!", "{"]
lignes.append("\tarchiveVersion = 1;")
lignes.append("\tclasses = {")
lignes.append("\t};")
lignes.append("\tobjectVersion = 56;")
lignes.append("\tobjects = {")
for identifiant, corps in objets:
    lignes.append(f"\t\t{identifiant} = {corps};")
lignes.append("\t};")
lignes.append(f"\trootObject = {ref('projet')} /* Project object */;")
lignes.append("}")
projet = ICI / "Searchee.xcodeproj"
projet.mkdir(exist_ok=True)
(projet / "project.pbxproj").write_text("\n".join(lignes) + "\n",
                                        encoding="utf-8")

schema = f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1500" version="1.7">
   <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES">
      <BuildActionEntries>
         <BuildActionEntry buildForTesting="YES" buildForRunning="YES"
            buildForProfiling="YES" buildForArchiving="YES"
            buildForAnalyzing="YES">
            <BuildableReference BuildableIdentifier="primary"
               BlueprintIdentifier="{ref('cible-app')}"
               BuildableName="Searchee.app" BlueprintName="Searchee"
               ReferencedContainer="container:Searchee.xcodeproj"/>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction buildConfiguration="Debug" selectedDebuggerIdentifier=""
      selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.PosixSpawn"
      shouldUseLaunchSchemeArgsEnv="YES"/>
   <LaunchAction buildConfiguration="Debug"
      selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.PosixSpawn"
      launchStyle="0" useCustomWorkingDirectory="NO"
      ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES"
      debugServiceExtension="internal" allowLocationSimulation="YES">
      <BuildableProductRunnable runnableDebuggingMode="0">
         <BuildableReference BuildableIdentifier="primary"
            BlueprintIdentifier="{ref('cible-app')}"
            BuildableName="Searchee.app" BlueprintName="Searchee"
            ReferencedContainer="container:Searchee.xcodeproj"/>
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction buildConfiguration="Release" shouldUseLaunchSchemeArgsEnv="YES"
      savedToolIdentifier="" useCustomWorkingDirectory="NO"
      debugDocumentVersioning="YES">
      <BuildableProductRunnable runnableDebuggingMode="0">
         <BuildableReference BuildableIdentifier="primary"
            BlueprintIdentifier="{ref('cible-app')}"
            BuildableName="Searchee.app" BlueprintName="Searchee"
            ReferencedContainer="container:Searchee.xcodeproj"/>
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction buildConfiguration="Debug"/>
   <ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>
'''
dossier_schema = projet / "xcshareddata" / "xcschemes"
dossier_schema.mkdir(parents=True, exist_ok=True)
(dossier_schema / "Searchee.xcscheme").write_text(schema, encoding="utf-8")
print(f"projet généré, version {VERSION}, {len(objets)} objets")
